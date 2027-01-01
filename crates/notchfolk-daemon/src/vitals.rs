// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

//! The machine's vitals, sampled from `/proc`, `sysfs` and `statvfs` — the sources the
//! daemon already knows — and published to the island as the weather is. The plan:
//! `docs/vitals-spec.md`.

use notchfolk_core::vitals::{
    CpuTimes, FanReading, InterfaceCounters, Memory, Metric, NetworkRate,
    cpu_usage as core_cpu_usage, fan_id, fan_label, network_rate_between, parse_cpu_line,
    parse_fan_rpm, parse_meminfo, parse_net_dev, parse_temperature, pick_cpu_sensor,
};
use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime};
use tokio::sync::Notify;
use tokio::time::MissedTickBehavior;
use zbus::object_server::InterfaceRef;
use zbus::{fdo, interface};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(default)]
pub struct SamplingConfig {
    pub enabled: bool,
    pub interval_seconds: u64,
    pub metrics: Option<BTreeSet<Metric>>,
}

impl Default for SamplingConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            interval_seconds: 2,
            metrics: None,
        }
    }
}

impl SamplingConfig {
    fn parse(text: &str) -> Result<Self, String> {
        let config: Self = serde_json::from_str(text).map_err(|err| err.to_string())?;
        if ![1, 2, 5, 10].contains(&config.interval_seconds) {
            return Err("interval_seconds must be one of 1, 2, 5 or 10".into());
        }
        if config.enabled && config.metrics.as_ref().is_some_and(BTreeSet::is_empty) {
            return Err("metrics must not be empty when sampling is enabled".into());
        }
        Ok(config)
    }

    fn interval(&self) -> Duration {
        Duration::from_secs(self.interval_seconds)
    }

    fn selected(&self) -> BTreeSet<Metric> {
        self.metrics.clone().unwrap_or_else(Metric::legacy_set)
    }
}

/// The CPU's two reads sit this far apart (ms): the delta between them is the usage.
const CPU_GAP: Duration = Duration::from_millis(250);

/// NVIDIA's tool gets this long before a sample gives up on it.
const NVIDIA_SMI_WITHIN: Duration = Duration::from_secs(5);

/// Everything the vitals page shows, published as one JSON over D-Bus.
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
pub struct Vitals {
    #[serde(default)]
    pub sampled_metrics: BTreeSet<Metric>,
    /// The aggregate CPU usage, 0-100; valid only when `cpu_available` is true.
    pub cpu_percent: f64,
    pub cpu_available: bool,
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
    /// The network's rates since the last sample (bytes/s); valid only when `network_available` is true.
    pub network_down_bytes_per_s: f64,
    pub network_up_bytes_per_s: f64,
    pub network_available: bool,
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
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fans: Option<Vec<FanReading>>,
}

impl Vitals {
    async fn sample(
        net_before: &mut Option<NetSample>,
        interval: Duration,
        metrics: &BTreeSet<Metric>,
        temperature: &mut Temperature,
        gpu: &mut Gpu,
        fans: &mut Fans,
    ) -> Vitals {
        Self::sample_in(
            net_before,
            interval,
            metrics,
            temperature,
            gpu,
            fans,
            Path::new("/sys/class/hwmon"),
        )
        .await
    }

    async fn sample_in(
        net_before: &mut Option<NetSample>,
        interval: Duration,
        metrics: &BTreeSet<Metric>,
        temperature: &mut Temperature,
        gpu: &mut Gpu,
        fans: &mut Fans,
        fan_root: &Path,
    ) -> Vitals {
        let mut sample = Self::default();
        if metrics.contains(&Metric::Cpu) {
            let (cpu, cpu_cores) = cpu_usage().await;
            sample.cpu_percent = cpu.unwrap_or(0.0);
            sample.cpu_available = cpu.is_some();
            sample.cpu_cores = cpu_cores;
            sample.sampled_metrics.insert(Metric::Cpu);
        }
        if metrics.contains(&Metric::Memory) {
            let memory = memory();
            sample.memory_used_bytes = memory.as_ref().map_or(0, |memory| memory.used_bytes);
            sample.memory_total_bytes = memory.as_ref().map_or(0, |memory| memory.total_bytes);
            sample.sampled_metrics.insert(Metric::Memory);
        }
        if metrics.contains(&Metric::Swap) {
            (sample.swap_used_bytes, sample.swap_total_bytes) = swap();
            sample.sampled_metrics.insert(Metric::Swap);
        }
        if metrics.contains(&Metric::Temperature) {
            sample.temperature_c = temperature.sample().unwrap_or(0) as f64;
            sample.sampled_metrics.insert(Metric::Temperature);
        }
        if metrics.contains(&Metric::Network) {
            let net_now = NetSample::read();
            let network = net_before
                .as_ref()
                .and_then(|before| net_now.rate_since(before, interval));
            *net_before = Some(net_now);
            sample.network_down_bytes_per_s = network.as_ref().map_or(0.0, |rate| rate.rx);
            sample.network_up_bytes_per_s = network.as_ref().map_or(0.0, |rate| rate.tx);
            sample.network_available = network.is_some();
            sample.sampled_metrics.insert(Metric::Network);
        }
        if metrics.contains(&Metric::Disk) {
            (sample.disk_used_bytes, sample.disk_total_bytes) =
                tokio::task::spawn_blocking(disk).await.unwrap_or((0, 0));
            sample.sampled_metrics.insert(Metric::Disk);
        }
        if metrics.contains(&Metric::Uptime) {
            sample.uptime_seconds = uptime_seconds();
            sample.sampled_metrics.insert(Metric::Uptime);
        }
        if metrics.contains(&Metric::Load) {
            (sample.load_1, sample.load_5, sample.load_15) = load_average();
            sample.sampled_metrics.insert(Metric::Load);
        }
        if metrics.contains(&Metric::Processes) {
            sample.process_count = processes();
            sample.sampled_metrics.insert(Metric::Processes);
        }
        if metrics.contains(&Metric::CpuFrequency) {
            sample.cpu_frequency_mhz = cpu_frequency();
            sample.sampled_metrics.insert(Metric::CpuFrequency);
        }
        let gpu_selected = metrics.contains(&Metric::Gpu);
        let (gpu_percent, gpu_frequency_mhz) =
            gpu.sample_selected_with(gpu_selected, probe_gpu).await;
        if gpu_selected {
            sample.gpu_percent = gpu_percent;
            sample.gpu_frequency_mhz = gpu_frequency_mhz;
            sample.sampled_metrics.insert(Metric::Gpu);
        }
        if metrics.contains(&Metric::Fan) {
            sample.fans = Some(fans.sample_in(fan_root));
            sample.sampled_metrics.insert(Metric::Fan);
        }
        sample
    }
}

#[derive(Debug)]
struct NetSample {
    counters: BTreeMap<String, InterfaceCounters>,
    monotonic: Instant,
    wall: SystemTime,
}

impl NetSample {
    fn read() -> Self {
        let counters = std::fs::read_to_string("/proc/net/dev")
            .map(|text| parse_net_dev(&text))
            .unwrap_or_default();
        Self {
            counters,
            monotonic: Instant::now(),
            wall: SystemTime::now(),
        }
    }

    fn rate_since(&self, before: &Self, interval: Duration) -> Option<NetworkRate> {
        let monotonic = self
            .monotonic
            .checked_duration_since(before.monotonic)?
            .as_secs_f64();
        let wall = self.wall.duration_since(before.wall).ok()?.as_secs_f64();
        network_rate_between(
            &before.counters,
            &self.counters,
            monotonic,
            wall,
            interval.as_secs_f64(),
        )
    }
}

fn cpu_counters() -> Vec<CpuTimes> {
    std::fs::read_to_string("/proc/stat")
        .map(|text| {
            text.lines()
                .filter(|line| line.starts_with("cpu"))
                .filter_map(parse_cpu_line)
                .collect()
        })
        .unwrap_or_default()
}

async fn cpu_usage() -> (Option<f64>, Vec<f64>) {
    let before = cpu_counters();
    tokio::time::sleep(CPU_GAP).await;
    let after = cpu_counters();
    let aggregate = before
        .first()
        .zip(after.first())
        .and_then(|(before, after)| core_cpu_usage(before, after));
    let cores = before
        .iter()
        .skip(1)
        .zip(after.iter().skip(1))
        .filter_map(|(before, after)| core_cpu_usage(before, after))
        .collect();
    (aggregate, cores)
}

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

fn memory() -> Option<Memory> {
    std::fs::read_to_string("/proc/meminfo")
        .ok()
        .and_then(|text| parse_meminfo(&text))
}

fn swap() -> (u64, u64) {
    let total = meminfo("SwapTotal:");
    let free = meminfo("SwapFree:");
    (total.saturating_sub(free), total)
}

#[derive(Debug, Default)]
struct Temperature {
    path: Option<PathBuf>,
    probed: bool,
}

impl Temperature {
    fn sample(&mut self) -> Option<u64> {
        self.sample_in(
            Path::new("/sys/class/hwmon"),
            Path::new("/sys/class/thermal"),
        )
    }

    fn sample_in(&mut self, hwmon: &Path, thermal: &Path) -> Option<u64> {
        if self.path.is_none() {
            if self.probed {
                return None;
            }
            self.path = probe_temperature(hwmon, thermal);
            self.probed = true;
        }
        let path = self.path.clone()?;
        let reading = read_text(&path).and_then(|text| parse_temperature(&text));
        if reading.is_none() {
            self.path = None;
            self.probed = false;
        }
        reading
    }
}

fn probe_temperature(hwmon: &Path, thermal: &Path) -> Option<PathBuf> {
    fn probe(root: &Path, prefix: &str, name: &str, reading: &str) -> Option<PathBuf> {
        let names = (0..16)
            .map(|index| read_text(&root.join(format!("{prefix}{index}")).join(name)))
            .collect::<Vec<_>>();
        let refs = names.iter().map(|name| name.as_deref()).collect::<Vec<_>>();
        let index = pick_cpu_sensor(&refs)?;
        Some(root.join(format!("{prefix}{index}")).join(reading))
    }
    probe(hwmon, "hwmon", "name", "temp1_input")
        .or_else(|| probe(thermal, "thermal_zone", "type", "temp"))
}

#[derive(Debug, Clone)]
struct FanChannel {
    device_name: String,
    device: String,
    channel: u32,
    label: Option<String>,
    rpm: Option<u64>,
}

impl FanChannel {
    fn reading(&self) -> FanReading {
        FanReading {
            id: fan_id(&self.device, self.channel),
            label: fan_label(
                &self.device_name,
                &self.device,
                self.channel,
                self.label.as_deref(),
            ),
            rpm: self.rpm,
        }
    }
}

#[derive(Debug, Default)]
struct Fans {
    known: BTreeMap<String, FanChannel>,
}

impl Fans {
    fn sample_in(&mut self, root: &Path) -> Vec<FanReading> {
        match discover_fans(root) {
            Ok(discovered) => {
                for channel in self.known.values_mut() {
                    channel.rpm = None;
                }
                for (id, channel) in discovered {
                    self.known.insert(id, channel);
                }
            }
            Err(_) => {
                for channel in self.known.values_mut() {
                    channel.rpm = None;
                }
            }
        }
        self.known.values().map(FanChannel::reading).collect()
    }
}

fn discover_fans(root: &Path) -> Result<BTreeMap<String, FanChannel>, String> {
    let mut channels = BTreeMap::new();
    for entry in std::fs::read_dir(root).map_err(|err| err.to_string())? {
        let entry = entry.map_err(|err| err.to_string())?;
        let device = entry.file_name().to_string_lossy().into_owned();
        if !device.starts_with("hwmon") {
            continue;
        }
        let device_path = entry.path();
        let entries = match std::fs::read_dir(&device_path) {
            Ok(entries) => entries,
            Err(err) => {
                if read_text(&device_path).is_some() {
                    continue;
                }
                return Err(err.to_string());
            }
        };
        let device_name = read_text(&device_path.join("name")).unwrap_or_default();
        for fan in entries {
            let fan = fan.map_err(|err| err.to_string())?;
            let name = fan.file_name().to_string_lossy().into_owned();
            let Some(digits) = name
                .strip_prefix("fan")
                .and_then(|name| name.strip_suffix("_input"))
                .filter(|digits| {
                    !digits.is_empty() && digits.chars().all(|character| character.is_ascii_digit())
                })
            else {
                continue;
            };
            let Ok(channel) = digits.parse::<u32>() else {
                continue;
            };
            let input = fan.path();
            let reading = read_text(&input);
            if reading.is_none() && std::fs::read_dir(&input).is_ok() {
                continue;
            }
            let rpm = reading.and_then(|text| parse_fan_rpm(&text));
            let id = fan_id(&device, channel);
            if channels.contains_key(&id) {
                return Err(format!("duplicate fan channel {id}"));
            }
            channels.insert(
                id,
                FanChannel {
                    device_name: device_name.clone(),
                    device: device.clone(),
                    channel,
                    label: read_text(&device_path.join(format!("fan{digits}_label"))),
                    rpm,
                },
            );
        }
    }
    Ok(channels)
}

/// The root filesystem's used and total (bytes), through `libc`'s own `statvfs`.
fn disk() -> (u64, u64) {
    use std::ffi::CString;
    let Ok(path) = CString::new("/") else {
        return (0, 0);
    };
    // SAFETY: `statvfs` writes into a plain buffer; `path` is a valid NUL-terminated C string.
    let mut stat: libc::statvfs = unsafe { std::mem::zeroed() };
    if unsafe { libc::statvfs(path.as_ptr(), &mut stat) } != 0 {
        return (0, 0);
    }
    let block = if stat.f_frsize > 0 {
        stat.f_frsize as u64
    } else {
        stat.f_bsize as u64
    };
    let total = stat.f_blocks as u64 * block;
    // What `df` calls used: everything not free for any user (reserved blocks included).
    let used = stat.f_blocks.saturating_sub(stat.f_bfree) as u64 * block;
    (used, total)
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
    async fn sample_selected_with(
        &mut self,
        selected: bool,
        probe: impl Fn() -> Option<GpuSource>,
    ) -> (Option<f64>, Option<f64>) {
        if !selected {
            return (None, None);
        }
        self.sample_with(probe).await
    }

    async fn sample_with(
        &mut self,
        probe: impl Fn() -> Option<GpuSource>,
    ) -> (Option<f64>, Option<f64>) {
        if self.source.is_none() {
            if self.probed {
                return (None, None);
            }
            self.source = probe();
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
    Some(value.round().clamp(0.0, 100.0))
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
    Some(
        ((1.0 - slept as f64 / milliseconds) * 100.0)
            .round()
            .clamp(0.0, 100.0),
    )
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
        return Some(((actual / highest).min(1.0) * 100.0).round());
    }
    Some(
        ((actual - floor) / (highest - floor) * 100.0)
            .round()
            .clamp(1.0, 100.0),
    )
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
    let busy = fields.next()?.trim().parse::<f64>().ok()?;
    let mhz = fields.next()?.trim().parse::<f64>().ok()?;
    if !busy.is_finite() || !mhz.is_finite() {
        return None;
    }
    Some((busy.round().clamp(0.0, 100.0), mhz.round()))
}

/// The vitals' own D-Bus interface, the shape the system's own state uses.
#[derive(Debug, Default)]
pub struct VitalsService {
    pub vitals: Vitals,
    config: SamplingConfig,
    wake: Arc<Notify>,
}

#[interface(name = "io.galyarderlabs.notchfolk.Vitals1")]
impl VitalsService {
    async fn set_config(&mut self, config: &str) -> fdo::Result<()> {
        self.config = SamplingConfig::parse(config)
            .map_err(|err| fdo::Error::InvalidArgs(err.to_string()))?;
        self.wake.notify_one();
        Ok(())
    }

    #[zbus(property)]
    fn vitals(&self) -> String {
        serde_json::to_string(&self.vitals).unwrap_or_default()
    }
}

fn reset_sampling(
    previous: &mut Option<Vitals>,
    net_before: &mut Option<NetSample>,
    temperature: &mut Temperature,
    gpu: &mut Gpu,
    fans: &mut Fans,
) {
    *previous = None;
    *net_before = None;
    *temperature = Temperature::default();
    *gpu = Gpu::default();
    *fans = Fans::default();
}

async fn sample_until_wake(
    wake: &Notify,
    sampling: impl std::future::Future<Output = Vitals>,
) -> Option<Vitals> {
    tokio::select! {
        _ = wake.notified() => None,
        sample = sampling => Some(sample),
    }
}

pub async fn run(iface: InterfaceRef<VitalsService>) {
    let wake = iface.get().await.wake.clone();
    let mut previous = None;
    let mut net_before = None;
    let mut temperature = Temperature::default();
    let mut gpu = Gpu::default();
    let mut fans = Fans::default();
    'config: loop {
        reset_sampling(
            &mut previous,
            &mut net_before,
            &mut temperature,
            &mut gpu,
            &mut fans,
        );
        let config = iface.get().await.config.clone();
        if !config.enabled {
            wake.notified().await;
            continue;
        }
        let metrics = config.selected();
        let mut ticker = tokio::time::interval(config.interval());
        ticker.set_missed_tick_behavior(MissedTickBehavior::Skip);
        loop {
            tokio::select! {
                _ = wake.notified() => continue 'config,
                _ = ticker.tick() => {
                    let sampling = Vitals::sample(
                        &mut net_before,
                        config.interval(),
                        &metrics,
                        &mut temperature,
                        &mut gpu,
                        &mut fans,
                    );
                    let outcome = sample_until_wake(&wake, sampling).await;
                    let Some(sample) = outcome else {
                        continue 'config;
                    };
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
            let mut net = None;
            let mut temperature = Temperature::default();
            let mut gpu = Gpu::default();
            let mut fans = Fans::default();
            let selected = Metric::legacy_set();
            Vitals::sample(
                &mut net,
                Duration::from_secs(2),
                &selected,
                &mut temperature,
                &mut gpu,
                &mut fans,
            )
            .await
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

    fn fixture(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("notchfolk-vitals-{name}-{}", std::process::id()));
        std::fs::remove_dir_all(&dir).ok();
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    async fn sample_with_fans(metrics: &BTreeSet<Metric>, fans: &mut Fans, root: &Path) -> Vitals {
        let mut net = None;
        let mut temperature = Temperature::default();
        let mut gpu = Gpu::default();
        Vitals::sample_in(
            &mut net,
            Duration::from_secs(2),
            metrics,
            &mut temperature,
            &mut gpu,
            fans,
            root,
        )
        .await
    }

    #[test]
    fn sampling_starts_disabled_and_accepts_only_the_supported_intervals() {
        assert_eq!(
            SamplingConfig::default(),
            SamplingConfig {
                enabled: false,
                interval_seconds: 2,
                metrics: None,
            }
        );
        for interval in [1, 2, 5, 10] {
            let config = SamplingConfig::parse(&format!(
                "{{\"enabled\":true,\"interval_seconds\":{interval}}}"
            ))
            .unwrap();
            assert!(config.enabled);
            assert_eq!(config.interval_seconds, interval);
        }
        for text in [
            "{}",
            "{\"enabled\":true,\"interval_seconds\":0}",
            "{\"enabled\":true,\"interval_seconds\":3}",
            "{\"enabled\":true,\"interval_seconds\":11}",
            "not json",
        ] {
            if text == "{}" {
                assert_eq!(
                    SamplingConfig::parse(text).unwrap(),
                    SamplingConfig::default()
                );
            } else {
                assert!(SamplingConfig::parse(text).is_err(), "{text}");
            }
        }
    }

    #[test]
    fn sampling_config_selects_only_known_legacy_metrics() {
        let absent = SamplingConfig::parse(r#"{"enabled":true,"interval_seconds":2}"#).unwrap();
        assert_eq!(absent.metrics, None);
        assert_eq!(absent.selected(), Metric::legacy_set());
        assert!(
            !serde_json::to_string(&absent.selected())
                .unwrap()
                .contains("fan")
        );

        for name in [
            "cpu",
            "memory",
            "swap",
            "temperature",
            "network",
            "disk",
            "uptime",
            "load",
            "processes",
            "cpu_frequency",
            "gpu",
        ] {
            let config = SamplingConfig::parse(&format!(
                r#"{{"enabled":true,"interval_seconds":2,"metrics":["{name}"]}}"#
            ))
            .unwrap();
            assert_eq!(
                serde_json::to_string(&config.selected()).unwrap(),
                format!("[\"{name}\"]")
            );
        }
        let all = SamplingConfig::parse(
            r#"{"enabled":true,"interval_seconds":2,"metrics":["cpu","memory","swap","temperature","network","disk","uptime","load","processes","cpu_frequency","gpu"]}"#,
        )
        .unwrap();
        assert_eq!(all.metrics, Some(Metric::legacy_set()));

        let disabled =
            SamplingConfig::parse(r#"{"enabled":false,"interval_seconds":2,"metrics":[]}"#)
                .unwrap();
        assert!(disabled.metrics.as_ref().unwrap().is_empty());
        assert!(disabled.selected().is_empty());
        for text in [
            r#"{"enabled":true,"interval_seconds":2,"metrics":[]}"#,
            r#"{"enabled":true,"interval_seconds":2,"metrics":["unknown"]}"#,
            "not json",
        ] {
            assert!(SamplingConfig::parse(text).is_err(), "{text}");
        }
    }

    #[tokio::test]
    async fn rejected_config_keeps_the_previously_accepted_selection() {
        let mut service = VitalsService::default();
        service
            .set_config(r#"{"enabled":true,"interval_seconds":5,"metrics":["cpu","memory"]}"#)
            .await
            .unwrap();
        let accepted = service.config.clone();
        assert_eq!(accepted.metrics.as_ref().unwrap().len(), 2);
        for text in [
            "not json",
            r#"{"enabled":true,"interval_seconds":2,"metrics":["unknown"]}"#,
            r#"{"enabled":true,"interval_seconds":2,"metrics":[]}"#,
        ] {
            let error = service.set_config(text).await.unwrap_err();
            assert!(matches!(error, fdo::Error::InvalidArgs(_)));
            assert_eq!(service.config, accepted);
        }
    }

    #[tokio::test]
    async fn selective_samples_keep_unrequested_compatibility_fields_at_defaults() {
        let selected = BTreeSet::from([Metric::Memory]);
        let mut net = None;
        let mut temperature = Temperature::default();
        let mut gpu = Gpu::default();
        let mut fans = Fans::default();
        let started = Instant::now();
        let sample = Vitals::sample(
            &mut net,
            Duration::from_secs(2),
            &selected,
            &mut temperature,
            &mut gpu,
            &mut fans,
        )
        .await;
        assert!(started.elapsed() < CPU_GAP, "an unselected CPU still slept");
        assert_eq!(sample.sampled_metrics, selected);
        assert_eq!(sample.cpu_percent, 0.0);
        assert!(!sample.cpu_available);
        assert!(sample.cpu_cores.is_empty());
        assert_eq!(sample.swap_used_bytes, 0);
        assert_eq!(sample.swap_total_bytes, 0);
        assert_eq!(sample.temperature_c, 0.0);
        assert_eq!(sample.network_down_bytes_per_s, 0.0);
        assert_eq!(sample.network_up_bytes_per_s, 0.0);
        assert!(!sample.network_available);
        assert_eq!(sample.disk_used_bytes, 0);
        assert_eq!(sample.disk_total_bytes, 0);
        assert_eq!(sample.uptime_seconds, 0);
        assert_eq!(sample.load_1, 0.0);
        assert_eq!(sample.load_5, 0.0);
        assert_eq!(sample.load_15, 0.0);
        assert_eq!(sample.process_count, 0);
        assert_eq!(sample.cpu_frequency_mhz, 0.0);
        assert_eq!(sample.gpu_percent, None);
        assert_eq!(sample.gpu_frequency_mhz, None);
        assert!(net.is_none(), "an unselected network replaced its baseline");
    }

    #[tokio::test]
    async fn every_legacy_selection_marks_exactly_its_sampler() {
        for metric in Metric::LEGACY {
            let selected = BTreeSet::from([metric]);
            let mut net = None;
            let mut temperature = Temperature::default();
            let mut gpu = Gpu::default();
            let mut fans = Fans::default();
            let sample = Vitals::sample(
                &mut net,
                Duration::from_secs(2),
                &selected,
                &mut temperature,
                &mut gpu,
                &mut fans,
            )
            .await;
            assert_eq!(sample.sampled_metrics, selected, "{metric:?}");
        }

        let selected = Metric::legacy_set();
        let mut net = None;
        let mut temperature = Temperature::default();
        let mut gpu = Gpu::default();
        let mut fans = Fans::default();
        let sample = Vitals::sample(
            &mut net,
            Duration::from_secs(2),
            &selected,
            &mut temperature,
            &mut gpu,
            &mut fans,
        )
        .await;
        assert_eq!(sample.sampled_metrics, selected);
        let json = serde_json::to_value(&sample).unwrap();
        assert_eq!(json["sampled_metrics"].as_array().unwrap().len(), 11);
        assert!(
            !json["sampled_metrics"]
                .as_array()
                .unwrap()
                .iter()
                .any(|metric| metric == "fan")
        );
    }

    #[tokio::test]
    async fn first_network_sample_only_establishes_a_baseline() {
        let selected = BTreeSet::from([Metric::Network]);
        let mut net = None;
        let mut temperature = Temperature::default();
        let mut gpu = Gpu::default();
        let mut fans = Fans::default();
        let first = Vitals::sample(
            &mut net,
            Duration::from_secs(2),
            &selected,
            &mut temperature,
            &mut gpu,
            &mut fans,
        )
        .await;
        assert!(net.is_some());
        assert!(!first.network_available);
        assert_eq!(first.network_down_bytes_per_s, 0.0);
        assert_eq!(first.network_up_bytes_per_s, 0.0);
        assert_eq!(first.sampled_metrics, selected);

        let monotonic = net.as_ref().unwrap().monotonic;
        let wall = net.as_ref().unwrap().wall;
        let memory = BTreeSet::from([Metric::Memory]);
        let second = Vitals::sample(
            &mut net,
            Duration::from_secs(2),
            &memory,
            &mut temperature,
            &mut gpu,
            &mut fans,
        )
        .await;
        assert_eq!(second.sampled_metrics, memory);
        assert_eq!(net.as_ref().unwrap().monotonic, monotonic);
        assert_eq!(net.as_ref().unwrap().wall, wall);
    }

    #[tokio::test]
    async fn gpu_probe_runs_only_when_gpu_is_selected() {
        use std::cell::Cell;

        let dir = fixture("gpu-selected");
        let path = dir.join("gpu_busy_percent");
        std::fs::write(&path, "7.6\n").unwrap();
        let calls = Cell::new(0);
        let probe = || {
            calls.set(calls.get() + 1);
            Some(GpuSource::Busy(path.clone()))
        };
        let mut gpu = Gpu::default();
        assert_eq!(gpu.sample_selected_with(false, &probe).await, (None, None));
        assert_eq!(calls.get(), 0);
        assert!(!gpu.probed);
        assert_eq!(
            gpu.sample_selected_with(true, &probe).await,
            (Some(8.0), None)
        );
        assert_eq!(calls.get(), 1);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn config_reset_clears_every_sampling_baseline() {
        let mut previous = Some(Vitals::default());
        let mut net = Some(NetSample::read());
        let mut temperature = Temperature {
            path: Some(PathBuf::from("/tmp/temperature")),
            probed: true,
        };
        let mut gpu = Gpu {
            source: Some(GpuSource::Nvidia),
            probed: true,
            idle_before: Some((1, Instant::now())),
        };
        let mut fans = Fans::default();
        fans.known.insert(
            "hwmon0-fan1".into(),
            FanChannel {
                device_name: "coretemp".into(),
                device: "hwmon0".into(),
                channel: 1,
                label: None,
                rpm: Some(1000),
            },
        );
        reset_sampling(
            &mut previous,
            &mut net,
            &mut temperature,
            &mut gpu,
            &mut fans,
        );
        assert!(previous.is_none());
        assert!(net.is_none());
        assert!(temperature.path.is_none());
        assert!(!temperature.probed);
        assert!(gpu.source.is_none());
        assert!(!gpu.probed);
        assert!(gpu.idle_before.is_none());
        assert!(fans.known.is_empty());
    }

    #[tokio::test]
    async fn accepted_config_cancels_inflight_sampling() {
        let mut service = VitalsService::default();
        let wake = service.wake.clone();
        let waiting = tokio::spawn(async move {
            sample_until_wake(&wake, std::future::pending::<Vitals>()).await
        });
        service
            .set_config(r#"{"enabled":true,"interval_seconds":2,"metrics":["cpu"]}"#)
            .await
            .unwrap();
        let outcome = tokio::time::timeout(Duration::from_secs(1), waiting)
            .await
            .unwrap()
            .unwrap();
        assert!(outcome.is_none());
    }

    #[test]
    fn temperature_prefers_hwmon_then_cpu_sensors_and_reprobes_after_a_failed_read() {
        let dir = fixture("temperature");
        let hwmon = dir.join("hwmon");
        let thermal = dir.join("thermal");
        let acpitz = hwmon.join("hwmon0");
        let coretemp = hwmon.join("hwmon1");
        std::fs::create_dir_all(&acpitz).unwrap();
        std::fs::create_dir_all(&coretemp).unwrap();
        std::fs::write(acpitz.join("name"), "acpitz\n").unwrap();
        std::fs::write(acpitz.join("temp1_input"), "30000\n").unwrap();
        std::fs::write(coretemp.join("name"), "coretemp\n").unwrap();
        std::fs::write(coretemp.join("temp1_input"), "54600\n").unwrap();
        let mut temperature = Temperature::default();
        assert_eq!(temperature.sample_in(&hwmon, &thermal), Some(55));
        assert_eq!(temperature.path, Some(coretemp.join("temp1_input")));
        std::fs::write(coretemp.join("temp1_input"), "unreadable\n").unwrap();
        assert_eq!(temperature.sample_in(&hwmon, &thermal), None);
        assert_eq!(temperature.path, None);
        assert!(!temperature.probed);
        std::fs::write(coretemp.join("temp1_input"), "55000\n").unwrap();
        assert_eq!(temperature.sample_in(&hwmon, &thermal), Some(55));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn temperature_falls_back_to_prioritized_thermal_zones() {
        let dir = fixture("thermal");
        let hwmon = dir.join("hwmon");
        let thermal = dir.join("thermal");
        let acpitz = thermal.join("thermal_zone0");
        let k10temp = thermal.join("thermal_zone1");
        std::fs::create_dir_all(&acpitz).unwrap();
        std::fs::create_dir_all(&k10temp).unwrap();
        std::fs::write(acpitz.join("type"), "acpitz\n").unwrap();
        std::fs::write(acpitz.join("temp"), "40000\n").unwrap();
        std::fs::write(k10temp.join("type"), "k10temp\n").unwrap();
        std::fs::write(k10temp.join("temp"), "50000\n").unwrap();
        let mut temperature = Temperature::default();
        assert_eq!(temperature.sample_in(&hwmon, &thermal), Some(50));
        assert_eq!(temperature.path, Some(k10temp.join("temp")));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[tokio::test]
    async fn gpu_reprobes_after_a_malformed_read() {
        let dir = fixture("gpu-reprobe");
        let path = dir.join("gpu_busy_percent");
        std::fs::write(&path, "7.6\n").unwrap();
        let mut gpu = Gpu::default();
        let probe = || Some(GpuSource::Busy(path.clone()));
        assert_eq!(gpu.sample_with(probe).await, (Some(8.0), None));
        std::fs::write(&path, "n/a\n").unwrap();
        assert_eq!(gpu.sample_with(probe).await, (None, None));
        assert!(gpu.source.is_none());
        assert!(!gpu.probed);
        std::fs::write(&path, "42\n").unwrap();
        assert_eq!(gpu.sample_with(probe).await, (Some(42.0), None));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[tokio::test]
    async fn gpu_counter_reset_is_unavailable_then_takes_a_fresh_baseline() {
        let dir = fixture("gpu-reset");
        let path = dir.join("rc6_residency_ms");
        std::fs::write(&path, "1000\n").unwrap();
        let mut gpu = Gpu::default();
        let probe = || Some(GpuSource::Idle(path.clone()));
        assert_eq!(gpu.sample_with(probe).await, (None, None));
        tokio::time::sleep(Duration::from_millis(5)).await;
        assert_eq!(gpu.sample_with(probe).await, (Some(100.0), None));
        std::fs::write(&path, "10\n").unwrap();
        assert_eq!(gpu.sample_with(probe).await, (None, None));
        assert!(gpu.source.is_some());
        tokio::time::sleep(Duration::from_millis(5)).await;
        assert_eq!(gpu.sample_with(probe).await, (Some(100.0), None));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn network_timestamps_reject_suspend_and_use_measured_elapsed_time() {
        let monotonic = Instant::now();
        let wall = SystemTime::now();
        let before = NetSample {
            counters: BTreeMap::from([("eth0".into(), InterfaceCounters { rx: 1000, tx: 500 })]),
            monotonic,
            wall,
        };
        let after = NetSample {
            counters: BTreeMap::from([("eth0".into(), InterfaceCounters { rx: 3048, tx: 1524 })]),
            monotonic: monotonic + Duration::from_secs(2),
            wall: wall + Duration::from_secs(2),
        };
        assert_eq!(
            after.rate_since(&before, Duration::from_secs(2)),
            Some(NetworkRate {
                rx: 1024.0,
                tx: 512.0
            })
        );
        let suspended = NetSample {
            wall: wall + Duration::from_secs(30),
            ..after
        };
        assert_eq!(suspended.rate_since(&before, Duration::from_secs(2)), None);
    }

    /// AMD's busy file is a whole percentage; a file with no number reads as no GPU, not as 0.
    #[test]
    fn gpu_busy_parses_and_clamps() {
        assert_eq!(parse_gpu_busy("42\n"), Some(42.0));
        assert_eq!(parse_gpu_busy("7.6"), Some(8.0));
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
        assert_eq!(idle_busy(0, 1, 3.0), Some(67.0));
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
        assert_eq!(parse_nvidia_smi("7.6, 1499.6\n"), Some((8.0, 1500.0)));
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

        let dir =
            std::env::temp_dir().join(format!("notchfolk-vitals-nvidia-{}", std::process::id()));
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
            let state = std::fs::read_to_string(format!("/proc/{pid}/stat")).unwrap_or_default();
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
        let (percent, mhz) = gpu.sample_selected_with(true, probe_gpu).await;
        if gpu.source.is_none() {
            assert_eq!(percent, None);
            assert_eq!(mhz, None);
        }
    }

    /// The D-Bus JSON carries the GPU figures, `null` when no card reports them: the shape the page reads,
    /// and distinct from an idle card's 0.
    #[test]
    fn the_json_carries_availability_and_the_gpu_figures() {
        let mut vitals = Vitals::default();
        let json = serde_json::to_value(&vitals).unwrap();
        assert!(json["gpu_percent"].is_null());
        assert!(json["gpu_frequency_mhz"].is_null());
        assert_eq!(json["cpu_available"], serde_json::json!(false));
        assert_eq!(json["network_available"], serde_json::json!(false));
        assert_eq!(json["cpu_percent"], serde_json::json!(0.0));
        assert_eq!(json["sampled_metrics"], serde_json::json!([]));
        vitals.cpu_available = true;
        vitals.network_available = true;
        vitals.gpu_percent = Some(0.0);
        vitals.gpu_frequency_mhz = Some(1500.0);
        vitals.sampled_metrics.extend([Metric::Cpu, Metric::Gpu]);
        let json = serde_json::to_value(&vitals).unwrap();
        assert_eq!(json["cpu_available"], serde_json::json!(true));
        assert_eq!(json["network_available"], serde_json::json!(true));
        assert_eq!(json["cpu_percent"], serde_json::json!(0.0));
        assert_eq!(json["gpu_percent"], serde_json::json!(0.0));
        assert_eq!(json["gpu_frequency_mhz"], serde_json::json!(1500.0));
        assert_eq!(json["sampled_metrics"], serde_json::json!(["cpu", "gpu"]));
    }

    #[test]
    fn fan_discovery_is_deterministic_labeled_and_read_only() {
        let dir = fixture("fan-discovery");
        let root = dir.join("hwmon");
        let cpu = root.join("hwmon0");
        let gpu = root.join("hwmon1");
        let other = root.join("hwmon2");
        for device in [&cpu, &gpu, &other] {
            std::fs::create_dir_all(device).unwrap();
        }
        std::fs::write(cpu.join("name"), "coretemp\n").unwrap();
        std::fs::write(cpu.join("fan1_input"), "1240\n").unwrap();
        std::fs::write(cpu.join("fan1_label"), " CPU fan \n").unwrap();
        std::fs::write(cpu.join("fan2_input"), "broken\n").unwrap();
        std::fs::write(gpu.join("name"), "gpu\n").unwrap();
        std::fs::write(gpu.join("fan2_input"), "0\n").unwrap();
        std::fs::write(gpu.join("fan2_label"), " GPU fan \n").unwrap();
        std::fs::write(other.join("fan1_input"), "800\n").unwrap();
        std::fs::write(other.join("fan1_label"), " \n").unwrap();
        let pwm = gpu.join("pwm1");
        std::fs::write(&pwm, "137\n").unwrap();
        let before = std::fs::metadata(&pwm).unwrap();

        let mut fans = Fans::default();
        let readings = fans.sample_in(&root);
        assert_eq!(
            readings
                .iter()
                .map(|reading| reading.id.as_str())
                .collect::<Vec<_>>(),
            ["hwmon0-fan1", "hwmon0-fan2", "hwmon1-fan2", "hwmon2-fan1"]
        );
        assert_eq!(
            readings
                .iter()
                .map(|reading| reading.label.as_str())
                .collect::<Vec<_>>(),
            ["CPU fan", "coretemp fan 2", "GPU fan", "hwmon2 fan 1"]
        );
        assert_eq!(
            readings
                .iter()
                .map(|reading| reading.rpm)
                .collect::<Vec<_>>(),
            [Some(1240), None, Some(0), Some(800)]
        );
        assert_eq!(std::fs::read_to_string(&pwm).unwrap(), "137\n");
        let after = std::fs::metadata(&pwm).unwrap();
        assert_eq!(after.len(), before.len());
        assert_eq!(after.modified().unwrap(), before.modified().unwrap());
        assert_eq!(
            after.permissions().readonly(),
            before.permissions().readonly()
        );
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn fan_channels_persist_through_failures_and_reappearance() {
        let dir = fixture("fan-persistence");
        let root = dir.join("hwmon");
        let cpu = root.join("hwmon0");
        std::fs::create_dir_all(&cpu).unwrap();
        std::fs::write(cpu.join("name"), "coretemp\n").unwrap();
        std::fs::write(cpu.join("fan1_label"), "CPU fan\n").unwrap();
        std::fs::write(cpu.join("fan1_input"), "1000\n").unwrap();
        let mut fans = Fans::default();
        assert_eq!(fans.sample_in(&root)[0].rpm, Some(1000));

        std::fs::write(cpu.join("fan1_input"), "malformed\n").unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(readings.len(), 1);
        assert_eq!(readings[0].rpm, None);
        std::fs::remove_file(cpu.join("fan1_input")).unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(readings.len(), 1);
        assert_eq!(readings[0].id, "hwmon0-fan1");
        assert_eq!(readings[0].rpm, None);

        std::fs::write(cpu.join("fan1_input"), "0\n").unwrap();
        assert_eq!(fans.sample_in(&root)[0].rpm, Some(0));
        let gpu = root.join("hwmon1");
        std::fs::create_dir_all(&gpu).unwrap();
        std::fs::write(gpu.join("name"), "gpu\n").unwrap();
        std::fs::write(gpu.join("fan1_input"), "2000\n").unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(
            readings
                .iter()
                .map(|reading| reading.id.as_str())
                .collect::<Vec<_>>(),
            ["hwmon0-fan1", "hwmon1-fan1"]
        );
        assert_eq!(readings[0].rpm, Some(0));
        assert_eq!(readings[1].rpm, Some(2000));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn fan_duplicate_discovery_rejects_the_complete_probe_and_retries() {
        let dir = fixture("fan-duplicates");
        let root = dir.join("hwmon");
        let cpu = root.join("hwmon0");
        std::fs::create_dir_all(&cpu).unwrap();
        std::fs::write(cpu.join("name"), "coretemp\n").unwrap();
        std::fs::write(cpu.join("fan1_input"), "1000\n").unwrap();
        std::fs::write(cpu.join("fan01_input"), "1001\n").unwrap();
        let mut fans = Fans::default();
        assert!(fans.sample_in(&root).is_empty());

        std::fs::remove_file(cpu.join("fan01_input")).unwrap();
        assert_eq!(fans.sample_in(&root)[0].rpm, Some(1000));
        std::fs::write(cpu.join("fan01_input"), "1001\n").unwrap();
        let gpu = root.join("hwmon1");
        std::fs::create_dir_all(&gpu).unwrap();
        std::fs::write(gpu.join("fan1_input"), "2000\n").unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(
            readings.len(),
            1,
            "a failed probe must not merge new channels"
        );
        assert_eq!(readings[0].id, "hwmon0-fan1");
        assert_eq!(readings[0].rpm, None);

        std::fs::remove_file(cpu.join("fan01_input")).unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(
            readings
                .iter()
                .map(|reading| reading.id.as_str())
                .collect::<Vec<_>>(),
            ["hwmon0-fan1", "hwmon1-fan1"]
        );
        assert_eq!(readings[0].rpm, Some(1000));
        assert_eq!(readings[1].rpm, Some(2000));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn fan_discovery_failure_marks_known_channels_unavailable_and_recovers() {
        let dir = fixture("fan-recovery");
        let root = dir.join("hwmon");
        let cpu = root.join("hwmon0");
        std::fs::create_dir_all(&cpu).unwrap();
        std::fs::write(cpu.join("name"), "coretemp\n").unwrap();
        std::fs::write(cpu.join("fan1_label"), "CPU fan\n").unwrap();
        std::fs::write(cpu.join("fan1_input"), "1200\n").unwrap();
        let mut fans = Fans::default();
        assert_eq!(fans.sample_in(&root)[0].rpm, Some(1200));

        std::fs::remove_dir_all(&root).unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(readings.len(), 1);
        assert_eq!(readings[0].rpm, None);
        std::fs::create_dir_all(&cpu).unwrap();
        std::fs::write(cpu.join("name"), "coretemp\n").unwrap();
        std::fs::write(cpu.join("fan1_label"), "Replacement fan\n").unwrap();
        std::fs::write(cpu.join("fan1_input"), "1400\n").unwrap();
        let readings = fans.sample_in(&root);
        assert_eq!(readings[0].rpm, Some(1400));
        assert_eq!(readings[0].label, "Replacement fan");
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[tokio::test]
    async fn fan_config_is_additive_and_rejected_updates_keep_the_previous_selection() {
        let only =
            SamplingConfig::parse(r#"{"enabled":true,"interval_seconds":2,"metrics":["fan"]}"#)
                .unwrap();
        assert_eq!(only.selected(), BTreeSet::from([Metric::Fan]));
        let absent = SamplingConfig::parse(r#"{"enabled":true,"interval_seconds":2}"#).unwrap();
        assert!(!absent.selected().contains(&Metric::Fan));

        let mut service = VitalsService::default();
        service
            .set_config(r#"{"enabled":true,"interval_seconds":5,"metrics":["cpu","fan"]}"#)
            .await
            .unwrap();
        let accepted = service.config.clone();
        assert_eq!(
            accepted.selected(),
            BTreeSet::from([Metric::Cpu, Metric::Fan])
        );
        for text in [
            r#"{"enabled":true,"interval_seconds":2,"metrics":["unknown"]}"#,
            r#"{"enabled":true,"interval_seconds":2,"metrics":[]}"#,
        ] {
            let error = service.set_config(text).await.unwrap_err();
            assert!(matches!(error, fdo::Error::InvalidArgs(_)));
            assert_eq!(service.config, accepted);
        }
    }

    #[tokio::test]
    async fn fan_sampling_is_selective_and_distinguishes_absent_from_empty() {
        let dir = fixture("fan-selective");
        let root = dir.join("hwmon");
        std::fs::create_dir_all(&root).unwrap();
        let mut fans = Fans::default();
        let memory = BTreeSet::from([Metric::Memory]);
        let sample = sample_with_fans(&memory, &mut fans, &root).await;
        assert_eq!(sample.sampled_metrics, memory);
        assert!(sample.fans.is_none());
        assert!(fans.known.is_empty());
        let json = serde_json::to_value(&sample).unwrap();
        assert!(json.get("fans").is_none());

        let fan = BTreeSet::from([Metric::Fan]);
        let sample = sample_with_fans(&fan, &mut fans, &root).await;
        assert_eq!(sample.sampled_metrics, fan);
        assert!(sample.fans.as_ref().is_some_and(Vec::is_empty));
        let json = serde_json::to_value(&sample).unwrap();
        assert_eq!(json["fans"], serde_json::json!([]));
        assert_eq!(json["sampled_metrics"], serde_json::json!(["fan"]));

        let cpu = root.join("hwmon0");
        std::fs::create_dir_all(&cpu).unwrap();
        std::fs::write(cpu.join("fan1_input"), "1000\n").unwrap();
        let sample = sample_with_fans(&memory, &mut fans, &root).await;
        assert!(sample.fans.is_none());
        assert!(fans.known.is_empty(), "an unselected fan probe ran");
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[tokio::test]
    async fn fan_json_preserves_zero_null_combined_metrics_and_legacy_field_types() {
        let dir = fixture("fan-json");
        let root = dir.join("hwmon");
        let cpu = root.join("hwmon0");
        std::fs::create_dir_all(&cpu).unwrap();
        std::fs::write(cpu.join("name"), "coretemp\n").unwrap();
        std::fs::write(cpu.join("fan1_label"), "CPU fan\n").unwrap();
        std::fs::write(cpu.join("fan1_input"), "0\n").unwrap();
        std::fs::write(cpu.join("fan2_label"), "Chassis fan\n").unwrap();
        std::fs::write(cpu.join("fan2_input"), "1.5\n").unwrap();
        let mut fans = Fans::default();
        let selected = BTreeSet::from([Metric::Memory, Metric::Fan]);
        let sample = sample_with_fans(&selected, &mut fans, &root).await;
        assert_eq!(sample.sampled_metrics, selected);
        let readings = sample.fans.as_ref().unwrap();
        assert_eq!(readings.len(), 2);
        assert_eq!(readings[0].id, "hwmon0-fan1");
        assert_eq!(readings[0].rpm, Some(0));
        assert_eq!(readings[1].id, "hwmon0-fan2");
        assert_eq!(readings[1].rpm, None);

        let json = serde_json::to_value(&sample).unwrap();
        assert_eq!(
            json["sampled_metrics"],
            serde_json::json!(["memory", "fan"])
        );
        assert_eq!(json["fans"][0]["rpm"], serde_json::json!(0));
        assert!(json["fans"][1]["rpm"].is_null());
        for key in [
            "cpu_percent",
            "memory_used_bytes",
            "memory_total_bytes",
            "disk_used_bytes",
            "uptime_seconds",
        ] {
            assert!(json[key].is_number(), "{key} changed type");
        }
        for key in ["cpu_available", "network_available"] {
            assert!(json[key].is_boolean(), "{key} changed type");
        }
        assert!(json["cpu_cores"].is_array());
        assert!(json["gpu_percent"].is_null());

        std::fs::remove_file(cpu.join("fan1_input")).unwrap();
        std::fs::write(cpu.join("fan2_input"), "1600\n").unwrap();
        let fan = BTreeSet::from([Metric::Fan]);
        let next = sample_with_fans(&fan, &mut fans, &root).await;
        assert_eq!(next.sampled_metrics, fan);
        let readings = next.fans.as_ref().unwrap();
        assert_eq!(readings.len(), 2);
        assert_eq!(readings[0].rpm, None);
        assert_eq!(readings[1].rpm, Some(1600));
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
