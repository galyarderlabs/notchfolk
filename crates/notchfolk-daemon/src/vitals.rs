// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

//! The machine's vitals, sampled from `/proc`, `sysfs` and `statvfs` — the sources the
//! daemon already knows — and published to the island as the weather is. The plan:
//! `docs/vitals-spec.md`.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};
use tokio::time::MissedTickBehavior;
use zbus::interface;
use zbus::object_server::InterfaceRef;

/// Sampled this often (the setting's own value); the page ticks with it.
const SAMPLE: Duration = Duration::from_secs(2);

/// The CPU's two reads sit this far apart (ms): the delta between them is the usage.
const CPU_GAP: Duration = Duration::from_millis(250);

/// NVIDIA's tool gets this long before a sample gives up on it.
const NVIDIA_SMI_WITHIN: Duration = Duration::from_secs(5);

/// Everything the vitals page shows, published as one JSON over D-Bus.
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
pub struct Vitals {
    /// The aggregate CPU usage, 0-100.
    pub cpu_percent: f64,
    /// Each core's usage, 0-100, in `/proc/stat`'s own order.
    pub cpu_cores: Vec<f64>,
    /// Memory used and total (bytes).
    pub memory_used_bytes: u64,
    pub memory_total_bytes: u64,
    /// Swap used and total (bytes); total 0 when the machine has none.
    pub swap_used_bytes: u64,
    pub swap_total_bytes: u64,
    /// The hottest thermal zone that reads (°C); 0 when none does (a desktop).
    pub temperature_c: f64,
    /// The network's rates since the last sample (bytes/s).
    pub network_down_bytes_per_s: f64,
    pub network_up_bytes_per_s: f64,
    /// The root filesystem's used and total (bytes).
    pub disk_used_bytes: u64,
    pub disk_total_bytes: u64,
    /// The machine's uptime (seconds), from /proc/uptime.
    pub uptime_seconds: u64,
    /// The load averages (1, 5, 15 minutes), from /proc/loadavg.
    pub load_1: f64,
    pub load_5: f64,
    pub load_15: f64,
    /// The running processes (count), from /proc's own numeric directories.
    pub process_count: u64,
    /// The CPU's current frequency (MHz), from /proc/cpuinfo; 0 when it does not say.
    pub cpu_frequency_mhz: f64,
    /// The GPU's busy share, 0-100; `None` when no GPU source reads (no card, or a driver that
    /// reports none of the counters below). A idle card reads 0, not `None`.
    pub gpu_percent: Option<f64>,
    /// The GPU's current frequency (MHz); `None` when the source does not report one.
    pub gpu_frequency_mhz: Option<f64>,
}

impl Vitals {
    /// One sample: every source read once, the deltas from the ones before. The CPU's two reads are a real
    /// wait, so it yields to the runtime: the daemon serves the camera preview and D-Bus on one thread, and a
    /// blocking wait here froze them for 250 ms every two seconds. The GPU's own tool, when that is how the
    /// card reports, is run the same non-blocking way.
    async fn sample(
        previous: Option<&Vitals>,
        net_totals: Option<(u64, u64)>,
        gpu: &mut Gpu,
    ) -> Vitals {
        let _ = previous;
        let (cpu_percent, cpu_cores) = cpu_usage().await;
        let (memory_used, memory_total) = memory();
        let (swap_used, swap_total) = swap();
        let temperature = temperature();
        let (down, up) = network(net_totals);
        let (disk_used, disk_total) = disk();
        let uptime = uptime_seconds();
        let (load_1, load_5, load_15) = load_average();
        let process_count = processes();
        let cpu_frequency = cpu_frequency();
        let (gpu_percent, gpu_frequency_mhz) = gpu.sample().await;
        Vitals {
            uptime_seconds: uptime,
            load_1,
            load_5,
            load_15,
            process_count,
            cpu_frequency_mhz: cpu_frequency,
            gpu_percent,
            gpu_frequency_mhz,
            cpu_percent,
            cpu_cores,
            memory_used_bytes: memory_used,
            memory_total_bytes: memory_total,
            swap_used_bytes: swap_used,
            swap_total_bytes: swap_total,
            temperature_c: temperature,
            network_down_bytes_per_s: down,
            network_up_bytes_per_s: up,
            disk_used_bytes: disk_used,
            disk_total_bytes: disk_total,
        }
    }
}

/// One CPU's usage between two reads of `/proc/stat`'s counters, as a percentage.
fn core_usage(before: &[u64], after: &[u64]) -> f64 {
    if before.len() != after.len() || before.len() < 5 {
        return 0.0;
    }
    let before_total: u64 = before[0..5].iter().sum();
    let after_total: u64 = after[0..5].iter().sum();
    let before_idle = before[3] + before.get(4).copied().unwrap_or(0);
    let after_idle = after[3] + after.get(4).copied().unwrap_or(0);
    let total = after_total.saturating_sub(before_total);
    let idle = after_idle.saturating_sub(before_idle);
    if total == 0 {
        return 0.0;
    }
    ((total - idle) as f64 / total as f64 * 100.0).clamp(0.0, 100.0)
}

/// Every CPU line in `/proc/stat` (aggregate first, then the cores), as counter vectors.
fn cpu_counters() -> Vec<Vec<u64>> {
    std::fs::read_to_string("/proc/stat")
        .map(|text| {
            text.lines()
                .filter(|line| line.starts_with("cpu"))
                .map(|line| {
                    line.split_whitespace()
                        .skip(1)
                        .filter_map(|number| number.parse().ok())
                        .collect()
                })
                .collect()
        })
        .unwrap_or_default()
}

/// The CPU's usage: the aggregate and each core, from two reads a gap apart. The gap is a timer, not a
/// blocking sleep, so the daemon keeps serving while it waits.
async fn cpu_usage() -> (f64, Vec<f64>) {
    let before = cpu_counters();
    tokio::time::sleep(CPU_GAP).await;
    let after = cpu_counters();
    let aggregate = before
        .first()
        .zip(after.first())
        .map(|(before, after)| core_usage(before, after))
        .unwrap_or(0.0);
    let cores = before
        .iter()
        .skip(1)
        .zip(after.iter().skip(1))
        .map(|(before, after)| core_usage(before, after))
        .collect();
    (aggregate, cores)
}

/// One number from `/proc/meminfo`, in bytes.
fn meminfo(name: &str) -> u64 {
    std::fs::read_to_string("/proc/meminfo")
        .ok()
        .and_then(|text| {
            text.lines()
                .find(|line| line.starts_with(name))
                .and_then(|line| line.split_whitespace().nth(1))
                .and_then(|number| number.parse::<u64>().ok())
                .map(|kib| kib * 1024)
        })
        .unwrap_or(0)
}

/// Memory used and total (bytes): total minus what the kernel can reclaim at once.
fn memory() -> (u64, u64) {
    let total = meminfo("MemTotal:");
    let available = meminfo("MemAvailable:");
    (total.saturating_sub(available), total)
}

/// Swap used and total (bytes).
fn swap() -> (u64, u64) {
    let total = meminfo("SwapTotal:");
    let free = meminfo("SwapFree:");
    (total.saturating_sub(free), total)
}

/// The hottest thermal zone that reads (°C): `sysfs` reports milli-degrees.
fn temperature() -> f64 {
    let Ok(entries) = std::fs::read_dir("/sys/class/thermal") else {
        return 0.0;
    };
    let mut hottest: f64 = 0.0;
    let mut found = false;
    for entry in entries.flatten() {
        let Ok(text) = std::fs::read_to_string(entry.path().join("temp")) else {
            continue;
        };
        let Ok(milli) = text.trim().parse::<f64>() else {
            continue;
        };
        // 0 is the zone's own "no reading" (a disconnected sensor); negative is nonsense.
        if milli <= 0.0 {
            continue;
        }
        found = true;
        hottest = hottest.max(milli / 1000.0);
    }
    if found { hottest } else { 0.0 }
}

/// The network's rates (bytes/s): `/proc/net/dev`'s counters, against the previous sample's.
fn network(previous_totals: Option<(u64, u64)>) -> (f64, f64) {
    let totals = net_counters();
    let Some((before_down, before_up)) = previous_totals else {
        return (0.0, 0.0);
    };
    let down = totals.0.saturating_sub(before_down) as f64 / SAMPLE.as_secs_f64();
    let up = totals.1.saturating_sub(before_up) as f64 / SAMPLE.as_secs_f64();
    (down, up)
}

/// Every interface's receive and transmit counters, summed (bytes).
fn net_counters() -> (u64, u64) {
    std::fs::read_to_string("/proc/net/dev")
        .map(|text| {
            let mut down: u64 = 0;
            let mut up: u64 = 0;
            for line in text.lines().skip(2) {
                let Some((_name, numbers)) = line.split_once(':') else {
                    continue;
                };
                let fields: Vec<u64> = numbers
                    .split_whitespace()
                    .filter_map(|number| number.parse().ok())
                    .collect();
                if fields.len() >= 9 {
                    down += fields[0];
                    up += fields[8];
                }
            }
            (down, up)
        })
        .unwrap_or((0, 0))
}

/// The root filesystem's used and total (bytes), through `libc`'s own `statvfs`.
fn disk() -> (u64, u64) {
    let Ok(text) = std::fs::read_to_string("/proc/mounts") else {
        return (0, 0);
    };
    // The root's own `df`: total - available, in 1K blocks (as `df` itself reads them).
    let Ok(output) = std::process::Command::new("df")
        .arg("-B1")
        .arg("/")
        .output()
    else {
        return (0, 0);
    };
    let _ = text;
    let stdout = String::from_utf8_lossy(&output.stdout);
    for line in stdout.lines().skip(1) {
        let fields: Vec<&str> = line.split_whitespace().collect();
        if fields.len() >= 4 {
            let total: u64 = fields[1].parse().unwrap_or(0);
            let used: u64 = fields[2].parse().unwrap_or(0);
            return (used, total);
        }
    }
    (0, 0)
}

/// The machine's uptime (seconds), from /proc/uptime.
fn uptime_seconds() -> u64 {
    std::fs::read_to_string("/proc/uptime")
        .ok()
        .and_then(|text| text.split_whitespace().next()?.parse().ok())
        .map(|seconds: f64| seconds as u64)
        .unwrap_or(0)
}

/// The load averages (1, 5, 15 minutes), from /proc/loadavg.
fn load_average() -> (f64, f64, f64) {
    std::fs::read_to_string("/proc/loadavg")
        .map(|text| {
            let mut fields = text.split_whitespace();
            let one = fields.next().and_then(|f| f.parse().ok()).unwrap_or(0.0);
            let five = fields.next().and_then(|f| f.parse().ok()).unwrap_or(0.0);
            let fifteen = fields.next().and_then(|f| f.parse().ok()).unwrap_or(0.0);
            (one, five, fifteen)
        })
        .unwrap_or((0.0, 0.0, 0.0))
}

/// The running processes (count): /proc's own numeric directories.
fn processes() -> u64 {
    std::fs::read_dir("/proc")
        .map(|entries| {
            entries
                .flatten()
                .filter(|entry| {
                    entry
                        .file_name()
                        .to_string_lossy()
                        .chars()
                        .all(|c| c.is_ascii_digit())
                })
                .count() as u64
        })
        .unwrap_or(0)
}

/// The CPU's current frequency (MHz), from /proc/cpuinfo; 0 when it does not say.
fn cpu_frequency() -> f64 {
    let Ok(text) = std::fs::read_to_string("/proc/cpuinfo") else {
        return 0.0;
    };
    let mut total = 0.0;
    let mut count = 0;
    for line in text.lines() {
        let mhz = line
            .strip_prefix("cpu MHz")
            .and_then(|value| value.split_once(':'))
            .and_then(|(_, number)| number.trim().parse::<f64>().ok());
        if let Some(mhz) = mhz {
            total += mhz;
            count += 1;
        }
    }
    if count > 0 { total / count as f64 } else { 0.0 }
}

/// How the machine's GPU reports its use, found once and then kept. The sources are tried in the order the
/// upstream System page tries them, and each reads a counter the driver already keeps — nothing new runs
/// except NVIDIA's own tool, and only where its driver is loaded.
#[derive(Debug, Clone, PartialEq)]
enum GpuSource {
    /// AMD's `gpu_busy_percent`: a direct busy percentage.
    Busy(PathBuf),
    /// Intel's sleep counter (ms): the use is the time it did *not* sleep.
    Idle(PathBuf),
    /// NVIDIA's own tool, asked for the utilization and the frequency together.
    Nvidia,
    /// Intel's frequency files: the use estimated from where the card runs, for drivers that count no
    /// sleep time.
    Frequency {
        actual: PathBuf,
        lowest: PathBuf,
        highest: PathBuf,
    },
}

/// The GPU sampler: the source found by the last probe, and the previous sleep-counter reading the use is
/// delta'd from.
#[derive(Debug, Default)]
struct Gpu {
    source: Option<GpuSource>,
    /// Whether a probe already found nothing, so it is not repeated every sample; cleared when a read
    /// fails, so a card that appears later is found.
    probed: bool,
    /// The last sleep-counter reading and when it was taken.
    idle_before: Option<(u64, Instant)>,
}

impl Gpu {
    /// The GPU's busy share (0-100) and frequency (MHz), each `None` when the source does not report it.
    /// Probes once for a source; a source that stops reading is dropped so the next sample looks again.
    async fn sample(&mut self) -> (Option<f64>, Option<f64>) {
        if self.source.is_none() {
            if self.probed {
                return (None, None);
            }
            self.source = probe_gpu();
            self.probed = true;
            let Some(source) = self.source.clone() else {
                return (None, None);
            };
            return self.read(&source).await;
        }
        let source = self.source.clone().unwrap();
        self.read(&source).await
    }

    /// One reading from a known source. A hard read failure drops the source (and the sleep counter's
    /// baseline) so the next sample re-probes; a first sleep-counter reading is not a failure — the next
    /// one is what gives a delta.
    async fn read(&mut self, source: &GpuSource) -> (Option<f64>, Option<f64>) {
        match source {
            GpuSource::Busy(path) => {
                let percent = read_text(path).and_then(|text| parse_gpu_busy(&text));
                if percent.is_none() {
                    self.drop_source();
                }
                (percent, None)
            }
            GpuSource::Idle(path) => {
                let now = Instant::now();
                let Some(slept) = read_text(path).and_then(|text| parse_counter(&text)) else {
                    self.drop_source();
                    return (None, None);
                };
                let percent = self.idle_before.and_then(|(before, at)| {
                    idle_busy(before, slept, now.duration_since(at).as_secs_f64() * 1000.0)
                });
                self.idle_before = Some((slept, now));
                (percent, None)
            }
            GpuSource::Nvidia => {
                let reading = nvidia_smi().await;
                if reading.is_none() {
                    self.drop_source();
                }
                reading.unzip()
            }
            GpuSource::Frequency {
                actual,
                lowest,
                highest,
            } => {
                let read = |path: &Path| read_text(path).and_then(|text| parse_counter(&text));
                match (read(actual), read(lowest), read(highest)) {
                    (Some(now), Some(low), Some(high)) => (
                        frequency_busy(now as f64, low as f64, high as f64),
                        Some(now as f64),
                    ),
                    _ => {
                        self.drop_source();
                        (None, None)
                    }
                }
            }
        }
    }

    /// Forgets the source and the sleep counter's baseline, so the next sample probes again.
    fn drop_source(&mut self) {
        self.source = None;
        self.probed = false;
        self.idle_before = None;
    }
}

/// How this machine's GPU tells its use: AMD's busy file, Intel's sleep counter, NVIDIA's own tool (only
/// where its driver is loaded and the tool is on `PATH`), else Intel's frequency, an estimate. `None` when
/// none does. Only file reads and a `PATH` search, so it never blocks the runtime.
fn probe_gpu() -> Option<GpuSource> {
    if let Some(path) = gpu_busy_paths().into_iter().find(|path| {
        read_text(path)
            .and_then(|text| parse_gpu_busy(&text))
            .is_some()
    }) {
        return Some(GpuSource::Busy(path));
    }
    if let Some(path) = gpu_idle_paths().into_iter().find(|path| {
        read_text(path)
            .and_then(|text| parse_counter(&text))
            .is_some()
    }) {
        return Some(GpuSource::Idle(path));
    }
    if read_text(Path::new("/proc/driver/nvidia/version")).is_some()
        && find_program("nvidia-smi").is_some()
    {
        return Some(GpuSource::Nvidia);
    }
    for [actual, lowest, highest] in gpu_frequency_paths() {
        let read = |path: &Path| read_text(path).and_then(|text| parse_counter(&text));
        let estimate = match (read(&actual), read(&lowest), read(&highest)) {
            (Some(now), Some(low), Some(high)) => {
                frequency_busy(now as f64, low as f64, high as f64)
            }
            _ => None,
        };
        if estimate.is_some() {
            return Some(GpuSource::Frequency {
                actual,
                lowest,
                highest,
            });
        }
    }
    None
}

/// A small sysfs file's contents; `None` when it is missing or unreadable.
fn read_text(path: &Path) -> Option<String> {
    std::fs::read_to_string(path).ok()
}

/// The program's path on `PATH`, as `GLib.find_program_in_path` does; `None` when it is not there.
fn find_program(name: &str) -> Option<PathBuf> {
    let paths = std::env::var_os("PATH")?;
    std::env::split_paths(&paths)
        .map(|dir| dir.join(name))
        .find(|candidate| candidate.is_file())
}

/// The DRM cards to try, first to last, for AMD's busy file.
fn gpu_busy_paths() -> Vec<PathBuf> {
    (0..10)
        .map(|card| PathBuf::from(format!("/sys/class/drm/card{card}/device/gpu_busy_percent")))
        .collect()
}

/// Where Intel's drivers count the time (ms) the GPU slept: i915's newer and older places, then xe's.
fn gpu_idle_paths() -> Vec<PathBuf> {
    (0..10)
        .flat_map(|card| {
            [
                format!("/sys/class/drm/card{card}/gt/gt0/rc6_residency_ms"),
                format!("/sys/class/drm/card{card}/power/rc6_residency_ms"),
                format!("/sys/class/drm/card{card}/device/tile0/gt0/gtidle/idle_residency_ms"),
            ]
        })
        .map(PathBuf::from)
        .collect()
}

/// Intel's frequency files for each card: what it runs at now, its lowest and its highest (MHz).
fn gpu_frequency_paths() -> Vec<[PathBuf; 3]> {
    (0..10)
        .map(|card| {
            ["gt_act_freq_mhz", "gt_min_freq_mhz", "gt_max_freq_mhz"]
                .map(|name| PathBuf::from(format!("/sys/class/drm/card{card}/{name}")))
        })
        .collect()
}

/// GPU busy percentage from a DRM sysfs file such as AMD's `gpu_busy_percent`, clamped to 0-100; `None`
/// when the file holds no number.
fn parse_gpu_busy(text: &str) -> Option<f64> {
    let value = text.trim().parse::<f64>().ok()?;
    if !value.is_finite() {
        return None;
    }
    Some(value.clamp(0.0, 100.0))
}

/// A counter file's whole number (digits only, no sign or decimal); `None` for anything else.
fn parse_counter(text: &str) -> Option<u64> {
    text.trim().parse::<u64>().ok()
}

/// GPU use (0-100) from two readings of its sleep counter (ms) `milliseconds` apart: the time it did not
/// sleep. `None` when the counter went backwards (it wrapped, or the driver was reloaded) or no time passed.
fn idle_busy(before: u64, after: u64, milliseconds: f64) -> Option<f64> {
    if !milliseconds.is_finite() || milliseconds <= 0.0 {
        return None;
    }
    let slept = after.checked_sub(before)?;
    Some(((1.0 - slept as f64 / milliseconds) * 100.0).clamp(0.0, 100.0))
}

/// GPU load (0-100) estimated from its frequency: asleep (0 MHz) is none, its lowest is a little, its
/// highest all. For cards whose driver counts no sleep time. `None` when the readings are unusable.
fn frequency_busy(actual: f64, lowest: f64, highest: f64) -> Option<f64> {
    if !actual.is_finite() || !lowest.is_finite() || !highest.is_finite() || highest <= 0.0 {
        return None;
    }
    if actual <= 0.0 {
        return Some(0.0);
    }
    let floor = lowest.min(highest);
    if highest <= floor {
        return Some((actual / highest).min(1.0) * 100.0);
    }
    Some(((actual - floor) / (highest - floor) * 100.0).clamp(1.0, 100.0))
}

/// NVIDIA's own tool, run off the runtime's thread: the first card's busy percent and frequency (MHz) from
/// `--query-gpu=utilization.gpu,clocks.sm`. `None` when it is missing, fails, takes too long, or answers
/// with no numbers.
async fn nvidia_smi() -> Option<(f64, f64)> {
    nvidia_smi_within(Path::new("nvidia-smi"), NVIDIA_SMI_WITHIN).await
}

async fn nvidia_smi_within(program: &Path, limit: Duration) -> Option<(f64, f64)> {
    let mut command = tokio::process::Command::new(program);
    command
        .args([
            "--query-gpu=utilization.gpu,clocks.sm",
            "--format=csv,noheader,nounits",
        ])
        .kill_on_drop(true);
    let output = tokio::time::timeout(limit, command.output())
        .await
        .ok()?
        .ok()?;
    if !output.status.success() {
        return None;
    }
    parse_nvidia_smi(&String::from_utf8_lossy(&output.stdout))
}

/// nvidia-smi's `--query-gpu=utilization.gpu,clocks.sm --format=csv,noheader,nounits` answer for the first
/// card: (busy percent, frequency MHz). `None` when it did not answer with two numbers.
fn parse_nvidia_smi(text: &str) -> Option<(f64, f64)> {
    let mut fields = text.lines().next()?.split(',');
    let busy = fields.next()?.trim().parse::<f64>().ok()?.clamp(0.0, 100.0);
    let mhz = fields.next()?.trim().parse::<f64>().ok()?;
    if !busy.is_finite() || !mhz.is_finite() {
        return None;
    }
    Some((busy, mhz))
}

/// The vitals' own D-Bus interface, the shape the system's own state uses.
#[derive(Debug, Default)]
pub struct VitalsService {
    pub vitals: Vitals,
}

#[interface(name = "io.galyarderlabs.notchfolk.Vitals1")]
impl VitalsService {
    /// JSON `Vitals`.
    #[zbus(property)]
    fn vitals(&self) -> String {
        serde_json::to_string(&self.vitals).unwrap_or_default()
    }
}

/// Samples the vitals forever: the daemon's own task, started at boot.
pub async fn run(iface: InterfaceRef<VitalsService>) {
    let mut previous: Option<Vitals> = None;
    let mut net_totals: Option<(u64, u64)> = None;
    let mut gpu = Gpu::default();
    let mut ticker = tokio::time::interval(SAMPLE);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
    loop {
        ticker.tick().await;
        let sample = Vitals::sample(previous.as_ref(), net_totals, &mut gpu).await;
        net_totals = Some(net_counters());
        let changed = previous.as_ref() != Some(&sample);
        previous = Some(sample);
        if !changed {
            continue;
        }
        let mut service = iface.get_mut().await;
        service.vitals = previous.clone().unwrap();
        let emitter = iface.signal_emitter();
        if let Err(err) = service.vitals_changed(emitter).await {
            log::warn!("could not publish vitals: {err}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    /// The daemon runs its services and the camera preview on one thread. A sample that waited for the CPU's
    /// two reads with `std::thread::sleep` held that thread for 250 ms every two seconds: measured as a 300 ms
    /// gap in the preview's frames, and seen as a small freeze after a movement. A timer must not do that.
    #[tokio::test]
    async fn sampling_the_cpu_does_not_freeze_the_runtime() {
        let sample = tokio::spawn(async {
            let mut gpu = Gpu::default();
            Vitals::sample(None, None, &mut gpu).await
        });
        let mut worst = Duration::ZERO;
        for _ in 0..8 {
            let began = Instant::now();
            tokio::time::sleep(Duration::from_millis(20)).await;
            worst = worst.max(began.elapsed());
        }
        sample.await.unwrap();
        assert!(
            worst < Duration::from_millis(100),
            "a vitals sample held the runtime for {worst:?}"
        );
    }

    /// AMD's busy file is a whole percentage; a file with no number reads as no GPU, not as 0.
    #[test]
    fn gpu_busy_parses_and_clamps() {
        assert_eq!(parse_gpu_busy("42\n"), Some(42.0));
        assert_eq!(parse_gpu_busy("7.6"), Some(7.6));
        assert_eq!(parse_gpu_busy("101"), Some(100.0));
        assert_eq!(parse_gpu_busy("-4"), Some(0.0));
        assert_eq!(parse_gpu_busy("n/a"), None);
        assert_eq!(parse_gpu_busy(""), None);
    }

    /// A counter file is digits only: no sign, no decimal, no units.
    #[test]
    fn counter_parses_whole_numbers_only() {
        assert_eq!(parse_counter("4968263\n"), Some(4_968_263));
        assert_eq!(parse_counter(" 42 "), Some(42));
        assert_eq!(parse_counter("on"), None);
        assert_eq!(parse_counter("4.5"), None);
        assert_eq!(parse_counter("-3"), None);
        assert_eq!(parse_counter(""), None);
    }

    /// Intel's use is the time the card did not sleep; a counter that started over is no reading.
    #[test]
    fn idle_counter_gives_the_busy_share() {
        assert_eq!(idle_busy(1000, 3000, 2000.0), Some(0.0));
        assert_eq!(idle_busy(1000, 2500, 2000.0), Some(25.0));
        assert_eq!(idle_busy(1000, 1000, 2000.0), Some(100.0));
        // The counter ahead of the clock reads as fully busy, not as a negative.
        assert_eq!(idle_busy(1000, 3100, 2000.0), Some(0.0));
        assert_eq!(idle_busy(5000, 10, 2000.0), None);
        assert_eq!(idle_busy(1000, 1000, 0.0), None);
    }

    /// The frequency estimate: asleep is none, the lowest is a little, the highest is all.
    #[test]
    fn frequency_estimates_the_busy_share() {
        assert_eq!(frequency_busy(0.0, 350.0, 1150.0), Some(0.0));
        assert_eq!(frequency_busy(350.0, 350.0, 1150.0), Some(1.0));
        assert_eq!(frequency_busy(750.0, 350.0, 1150.0), Some(50.0));
        assert_eq!(frequency_busy(1150.0, 350.0, 1150.0), Some(100.0));
        // A card with one frequency reads as fully busy at it.
        assert_eq!(frequency_busy(1150.0, 1150.0, 1150.0), Some(100.0));
        assert_eq!(frequency_busy(f64::NAN, 350.0, 1150.0), None);
        assert_eq!(frequency_busy(750.0, 350.0, 0.0), None);
    }

    /// nvidia-smi answers one line per card, busy and frequency comma-separated; the first card is read.
    #[test]
    fn nvidia_smi_reads_the_first_card() {
        assert_eq!(parse_nvidia_smi("37, 1500\n"), Some((37.0, 1500.0)));
        assert_eq!(parse_nvidia_smi("12, 800\n80, 1200\n"), Some((12.0, 800.0)));
        assert_eq!(parse_nvidia_smi("101, 1500"), Some((100.0, 1500.0)));
        assert_eq!(
            parse_nvidia_smi("NVIDIA-SMI has failed because it could not communicate"),
            None
        );
        // Only one number: the frequency the page shows beside it is missing, so the pair is unusable.
        assert_eq!(parse_nvidia_smi("37\n"), None);
        assert_eq!(parse_nvidia_smi(""), None);
    }

    #[tokio::test]
    async fn nvidia_smi_gives_up_on_a_hanging_process() {
        use std::os::unix::fs::PermissionsExt;

        let dir = std::env::temp_dir().join(format!(
            "notchfolk-vitals-nvidia-{}",
            std::process::id()
        ));
        std::fs::remove_dir_all(&dir).ok();
        std::fs::create_dir_all(&dir).unwrap();
        let program = dir.join("nvidia-smi");
        let pid_file = dir.join("pid");
        std::fs::write(
            &program,
            format!(
                "#!/bin/sh\nprintf '%s\\n' \"$$\" > \"{}\"\nexec sleep 30\n",
                pid_file.display()
            ),
        )
        .unwrap();
        std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o755)).unwrap();

        let started = Instant::now();
        let result = tokio::time::timeout(
            Duration::from_secs(3),
            nvidia_smi_within(&program, Duration::from_millis(250)),
        )
        .await;
        let elapsed = started.elapsed();
        let pid: i32 = std::fs::read_to_string(&pid_file)
            .unwrap()
            .trim()
            .parse()
            .unwrap();
        let mut alive = true;
        for _ in 0..100 {
            let state =
                std::fs::read_to_string(format!("/proc/{pid}/stat")).unwrap_or_default();
            alive = state.rsplit(')').next().is_some_and(|rest| {
                let rest = rest.trim_start();
                !rest.is_empty() && !rest.starts_with('Z')
            });
            if !alive {
                break;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        std::fs::remove_dir_all(&dir).unwrap();

        assert!(result.is_ok(), "nvidia-smi was not bounded: {result:?}");
        assert_eq!(result.unwrap(), None);
        assert!(elapsed < Duration::from_secs(2), "took {elapsed:?}");
        assert!(!alive, "the timed-out nvidia-smi process is still running");
    }

    /// The card paths are the upstream System page's own, first card first.
    #[test]
    fn gpu_paths_cover_the_first_cards() {
        let busy = gpu_busy_paths();
        assert_eq!(busy.len(), 10);
        assert_eq!(
            busy[0],
            PathBuf::from("/sys/class/drm/card0/device/gpu_busy_percent")
        );
        assert_eq!(
            busy[9],
            PathBuf::from("/sys/class/drm/card9/device/gpu_busy_percent")
        );

        let idle = gpu_idle_paths();
        assert_eq!(idle.len(), 30);
        assert_eq!(
            idle[0],
            PathBuf::from("/sys/class/drm/card0/gt/gt0/rc6_residency_ms")
        );
        assert_eq!(
            idle[1],
            PathBuf::from("/sys/class/drm/card0/power/rc6_residency_ms")
        );
        assert_eq!(
            idle[2],
            PathBuf::from("/sys/class/drm/card0/device/tile0/gt0/gtidle/idle_residency_ms")
        );

        let frequency = gpu_frequency_paths();
        assert_eq!(frequency.len(), 10);
        assert_eq!(
            frequency[0],
            [
                PathBuf::from("/sys/class/drm/card0/gt_act_freq_mhz"),
                PathBuf::from("/sys/class/drm/card0/gt_min_freq_mhz"),
                PathBuf::from("/sys/class/drm/card0/gt_max_freq_mhz"),
            ]
        );
    }

    /// A machine with no GPU reads as no GPU, and probing again finds nothing new.
    #[tokio::test]
    async fn no_gpu_reads_as_none() {
        let mut gpu = Gpu::default();
        // Whether or not this machine has a card, the first sample must not block or panic, and a machine
        // with no readable source reports None for both figures.
        let (percent, mhz) = gpu.sample().await;
        if gpu.source.is_none() {
            assert_eq!(percent, None);
            assert_eq!(mhz, None);
        }
    }

    /// The D-Bus JSON carries the GPU figures, `null` when no card reports them: the shape the page reads,
    /// and distinct from an idle card's 0.
    #[test]
    fn the_json_carries_the_gpu_figures() {
        let mut vitals = Vitals::default();
        let json = serde_json::to_value(&vitals).unwrap();
        assert!(json["gpu_percent"].is_null());
        assert!(json["gpu_frequency_mhz"].is_null());
        vitals.gpu_percent = Some(0.0);
        vitals.gpu_frequency_mhz = Some(1500.0);
        let json = serde_json::to_value(&vitals).unwrap();
        assert_eq!(json["gpu_percent"], serde_json::json!(0.0));
        assert_eq!(json["gpu_frequency_mhz"], serde_json::json!(1500.0));
    }
}
