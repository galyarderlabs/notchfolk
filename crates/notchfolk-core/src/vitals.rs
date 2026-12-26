// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Metric {
    Cpu,
    Memory,
    Swap,
    Temperature,
    Network,
    Disk,
    Uptime,
    Load,
    Processes,
    CpuFrequency,
    Gpu,
    Fan,
}

impl Metric {
    pub const LEGACY: [Self; 11] = [
        Self::Cpu,
        Self::Memory,
        Self::Swap,
        Self::Temperature,
        Self::Network,
        Self::Disk,
        Self::Uptime,
        Self::Load,
        Self::Processes,
        Self::CpuFrequency,
        Self::Gpu,
    ];

    pub fn legacy_set() -> BTreeSet<Self> {
        Self::LEGACY.into_iter().collect()
    }
}

pub fn parse_fan_rpm(text: &str) -> Option<u64> {
    text.trim().parse::<u64>().ok()
}

pub fn fan_id(device: &str, channel: u32) -> String {
    format!("{device}-fan{channel}")
}

pub fn fan_label(device_name: &str, device: &str, channel: u32, label: Option<&str>) -> String {
    label
        .map(str::trim)
        .filter(|label| !label.is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| {
            let name = device_name.trim();
            if name.is_empty() {
                format!("{device} fan {channel}")
            } else {
                format!("{name} fan {channel}")
            }
        })
}

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct FanReading {
    pub id: String,
    pub label: String,
    pub rpm: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CpuTimes {
    pub idle: u64,
    pub total: u64,
    counters: [u64; 8],
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Memory {
    pub total_bytes: u64,
    pub available_bytes: u64,
    pub used_bytes: u64,
}

impl Memory {
    pub fn used_share(&self) -> f64 {
        self.used_bytes as f64 / self.total_bytes as f64
    }
}

pub fn parse_cpu_line(line: &str) -> Option<CpuTimes> {
    let mut fields = line.split_whitespace();
    let label = fields.next()?;
    let suffix = label.strip_prefix("cpu")?;
    if !suffix.is_empty() && !suffix.chars().all(|character| character.is_ascii_digit()) {
        return None;
    }
    let values = fields
        .take(8)
        .map(|field| field.parse::<u64>().ok())
        .collect::<Option<Vec<_>>>()?;
    if values.len() < 4 {
        return None;
    }
    let mut counters = [0_u64; 8];
    counters[..values.len()].copy_from_slice(&values);
    let total = counters
        .iter()
        .try_fold(0_u64, |sum, value| sum.checked_add(*value))?;
    let idle = counters[3].checked_add(counters[4])?;
    if total == 0 {
        return None;
    }
    Some(CpuTimes {
        idle,
        total,
        counters,
    })
}

pub fn parse_cpu_stat(text: &str) -> Option<CpuTimes> {
    text.lines()
        .find(|line| line.starts_with("cpu "))
        .and_then(parse_cpu_line)
}

pub fn cpu_usage(before: &CpuTimes, after: &CpuTimes) -> Option<f64> {
    if before
        .counters
        .iter()
        .zip(after.counters.iter())
        .any(|(previous, current)| current < previous)
    {
        return None;
    }
    let total = after.total.checked_sub(before.total)?;
    let idle = after.idle.checked_sub(before.idle)?;
    if total == 0 || idle > total {
        return None;
    }
    Some((1.0 - idle as f64 / total as f64) * 100.0)
}

pub fn parse_meminfo(text: &str) -> Option<Memory> {
    let mut total = None;
    let mut available = None;
    for line in text.lines() {
        let Some((name, value)) = line.split_once(':') else {
            continue;
        };
        let target = match name.trim() {
            "MemTotal" => &mut total,
            "MemAvailable" => &mut available,
            _ => continue,
        };
        *target = value
            .split_whitespace()
            .next()?
            .parse::<u64>()
            .ok()?
            .checked_mul(1024);
    }
    let total_bytes = total?;
    let available_bytes = available?;
    if total_bytes == 0 {
        return None;
    }
    Some(Memory {
        total_bytes,
        available_bytes,
        used_bytes: total_bytes.saturating_sub(available_bytes),
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct InterfaceCounters {
    pub rx: u64,
    pub tx: u64,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct NetworkRate {
    pub rx: f64,
    pub tx: f64,
}

pub fn parse_net_dev(text: &str) -> std::collections::BTreeMap<String, InterfaceCounters> {
    let mut interfaces = std::collections::BTreeMap::new();
    for line in text.lines() {
        let Some((name, values)) = line.split_once(':') else {
            continue;
        };
        let name = name.trim();
        if name.is_empty() {
            continue;
        }
        let fields = values.split_whitespace().collect::<Vec<_>>();
        if fields.len() < 9 {
            continue;
        }
        let (Ok(rx), Ok(tx)) = (fields[0].parse::<u64>(), fields[8].parse::<u64>()) else {
            continue;
        };
        interfaces.insert(name.to_string(), InterfaceCounters { rx, tx });
    }
    interfaces
}

pub fn is_virtual_interface(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    if name.contains('.')
        || name == "lo"
        || [
            "docker",
            "veth",
            "virbr",
            "tun",
            "tap",
            "wg",
            "tailscale",
            "zt",
            "podman",
            "cni",
            "flannel",
            "kube",
            "cali",
            "vnet",
            "vmnet",
            "vboxnet",
            "dummy",
            "ifb",
            "bond",
            "macvlan",
            "ipvlan",
            "vxlan",
            "geneve",
        ]
        .iter()
        .any(|prefix| name.starts_with(prefix))
    {
        return true;
    }
    name.strip_prefix("br").is_some_and(|rest| {
        rest.is_empty()
            || rest.starts_with('-')
            || rest
                .chars()
                .next()
                .is_some_and(|character| character.is_ascii_digit())
    })
}

pub fn network_rate(
    before: &std::collections::BTreeMap<String, InterfaceCounters>,
    after: &std::collections::BTreeMap<String, InterfaceCounters>,
    seconds: f64,
) -> Option<NetworkRate> {
    if !seconds.is_finite() || seconds <= 0.0 {
        return None;
    }
    let mut rx = 0_u128;
    let mut tx = 0_u128;
    let mut shared = 0_usize;
    for (name, current) in after {
        if is_virtual_interface(name) {
            continue;
        }
        let Some(previous) = before.get(name) else {
            continue;
        };
        let (Some(delta_rx), Some(delta_tx)) = (
            current.rx.checked_sub(previous.rx),
            current.tx.checked_sub(previous.tx),
        ) else {
            continue;
        };
        shared += 1;
        rx += u128::from(delta_rx);
        tx += u128::from(delta_tx);
    }
    if shared == 0 {
        return None;
    }
    Some(NetworkRate {
        rx: rx as f64 / seconds,
        tx: tx as f64 / seconds,
    })
}

pub fn rates_reliable(monotonic_seconds: f64, wall_seconds: f64, interval_seconds: f64) -> bool {
    if !monotonic_seconds.is_finite()
        || !wall_seconds.is_finite()
        || !interval_seconds.is_finite()
        || monotonic_seconds <= 0.0
        || wall_seconds <= 0.0
        || interval_seconds <= 0.0
        || wall_seconds - monotonic_seconds > 5.0
    {
        return false;
    }
    monotonic_seconds <= (interval_seconds * 4.0).max(20.0)
}

pub fn network_rate_between(
    before: &std::collections::BTreeMap<String, InterfaceCounters>,
    after: &std::collections::BTreeMap<String, InterfaceCounters>,
    monotonic_seconds: f64,
    wall_seconds: f64,
    interval_seconds: f64,
) -> Option<NetworkRate> {
    if !rates_reliable(monotonic_seconds, wall_seconds, interval_seconds) {
        return None;
    }
    network_rate(before, after, monotonic_seconds)
}

pub fn parse_temperature(text: &str) -> Option<u64> {
    let milli = text.trim().parse::<u64>().ok()?;
    let degrees = (milli as f64 / 1000.0).round() as u64;
    (1..150).contains(&degrees).then_some(degrees)
}

pub fn pick_cpu_sensor(names: &[Option<&str>]) -> Option<usize> {
    const PRIORITY: [&str; 9] = [
        "coretemp",
        "k10temp",
        "zenpower",
        "x86_pkg_temp",
        "cpu_thermal",
        "cpu-thermal",
        "soc_thermal",
        "cpuss0-thermal",
        "acpitz",
    ];
    PRIORITY.iter().find_map(|wanted| {
        names
            .iter()
            .position(|name| name.is_some_and(|name| name.trim().eq_ignore_ascii_case(wanted)))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_metrics_have_stable_snake_case_ids() {
        assert_eq!(
            serde_json::to_string(&Metric::LEGACY).unwrap(),
            r#"["cpu","memory","swap","temperature","network","disk","uptime","load","processes","cpu_frequency","gpu"]"#
        );
        assert_eq!(Metric::legacy_set().len(), 11);
        assert_eq!(Metric::legacy_set(), Metric::LEGACY.into_iter().collect());
    }

    fn cpu(line: &str) -> CpuTimes {
        parse_cpu_line(line).unwrap()
    }

    #[test]
    fn cpu_totals_exclude_guest_time_and_include_iowait_as_idle() {
        let parsed = cpu("cpu  100 0 50 850 0 0 0 0 900 900");
        assert_eq!(parsed.idle, 850);
        assert_eq!(parsed.total, 1000);
        let parsed = cpu("cpu 10 0 10 70 10 0 0 0");
        assert_eq!(parsed.idle, 80);
        assert_eq!(parsed.total, 100);
        let core = cpu("cpu0 1 2 3 4 5 6 7 8 900 900");
        assert_eq!(core.idle, 9);
        assert_eq!(core.total, 36);
    }

    #[test]
    fn malformed_or_missing_cpu_counters_are_unavailable() {
        assert!(parse_cpu_line("cpu 1 2 3").is_none());
        assert!(parse_cpu_line("cpu 1 2 nope 4").is_none());
        assert!(parse_cpu_line("cpu 1 2 3 4 nope").is_none());
        assert!(parse_cpu_stat("intr 1 2 3").is_none());
        assert!(parse_cpu_stat("cpu0 1 2 3 4").is_none());
    }

    #[test]
    fn cpu_usage_rejects_reset_zero_and_impossible_deltas() {
        let before = cpu("cpu 100 0 50 800 50 0 0 0");
        let after = cpu("cpu 150 0 100 850 50 0 50 0");
        assert_eq!(cpu_usage(&before, &after), Some(75.0));
        assert_eq!(
            cpu_usage(&cpu("cpu 0 0 0 100"), &cpu("cpu 0 0 0 200")),
            Some(0.0)
        );
        assert_eq!(
            cpu_usage(&cpu("cpu 0 0 0 100"), &cpu("cpu 0 0 0 100")),
            None
        );
        assert_eq!(
            cpu_usage(&cpu("cpu 100 0 0 100"), &cpu("cpu 50 0 0 50")),
            None
        );
        let inconsistent_before = CpuTimes {
            idle: 10,
            total: 100,
            counters: [0; 8],
        };
        let inconsistent_after = CpuTimes {
            idle: 22,
            total: 110,
            counters: [0; 8],
        };
        assert_eq!(cpu_usage(&inconsistent_before, &inconsistent_after), None);
        assert_eq!(
            cpu_usage(&cpu("cpu 100 0 0 100"), &cpu("cpu 90 10 0 110")),
            None
        );
    }

    #[test]
    fn memory_uses_available_and_clamps_only_used() {
        let parsed =
            parse_meminfo("MemTotal: 16000000 kB\nMemFree: 100000 kB\nMemAvailable: 4000000 kB\n")
                .unwrap();
        assert_eq!(parsed.total_bytes, 16_000_000 * 1024);
        assert_eq!(parsed.available_bytes, 4_000_000 * 1024);
        assert_eq!(parsed.used_bytes, 12_000_000 * 1024);
        assert_eq!(parsed.used_share(), 0.75);
        let over = parse_meminfo("MemTotal: 100 kB\nMemAvailable: 200 kB").unwrap();
        assert_eq!(over.available_bytes, 200 * 1024);
        assert_eq!(over.used_bytes, 0);
        assert_eq!(over.used_share(), 0.0);
    }

    #[test]
    fn missing_zero_or_malformed_memory_is_unavailable() {
        assert!(parse_meminfo("MemTotal: 100 kB\nMemFree: 50 kB").is_none());
        assert!(parse_meminfo("MemTotal: 0 kB\nMemAvailable: 0 kB").is_none());
        assert!(parse_meminfo("MemTotal: nope kB\nMemAvailable: 50 kB").is_none());
        assert!(parse_meminfo("MemTotal: 100 kB\nMemAvailable: nope kB").is_none());
        assert!(parse_meminfo("").is_none());
    }

    fn net(entries: &[(&str, u64, u64)]) -> std::collections::BTreeMap<String, InterfaceCounters> {
        entries
            .iter()
            .map(|(name, rx, tx)| (name.to_string(), InterfaceCounters { rx: *rx, tx: *tx }))
            .collect()
    }

    #[test]
    fn net_dev_parses_each_interface_and_skips_malformed_lines() {
        let text = "Inter-| Receive | Transmit\n face |bytes|bytes\n lo: 1000 0 0 0 0 0 0 0 1000 0 0 0 0 0 0 0\n eth0: 2048 0 0 0 0 0 0 0 1024 0 0 0 0 0 0 0\n broken: nope 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0\nshort: 1 2\n";
        let interfaces = parse_net_dev(text);
        assert_eq!(interfaces.len(), 2);
        assert_eq!(interfaces["lo"], InterfaceCounters { rx: 1000, tx: 1000 });
        assert_eq!(interfaces["eth0"], InterfaceCounters { rx: 2048, tx: 1024 });
        assert!(parse_net_dev("").is_empty());
    }

    #[test]
    fn virtual_interfaces_and_vlans_are_excluded() {
        for name in [
            "lo",
            "docker0",
            "veth1a2b",
            "virbr0",
            "br",
            "br0",
            "br-1a2b",
            "tun0",
            "tap0",
            "wg0",
            "tailscale0",
            "zt0",
            "podman0",
            "cni0",
            "flannel0",
            "kube0",
            "cali0",
            "vnet0",
            "vmnet0",
            "vboxnet0",
            "dummy0",
            "ifb0",
            "bond0",
            "macvlan0",
            "ipvlan0",
            "vxlan0",
            "geneve0",
            "eth0.100",
            "DOCKER0",
        ] {
            assert!(is_virtual_interface(name), "{name}");
        }
        for name in ["eth0", "wlan0", "enp3s0", "bridge"] {
            assert!(!is_virtual_interface(name), "{name}");
        }
    }

    #[test]
    fn network_rates_use_only_shared_physical_counters() {
        let before = net(&[("eth0", 1000, 500), ("docker0", 999, 999)]);
        let after = net(&[("eth0", 3048, 1524), ("docker0", 1999, 1999)]);
        assert_eq!(
            network_rate(&before, &after, 2.0),
            Some(NetworkRate {
                rx: 1024.0,
                tx: 512.0
            })
        );
        let with_new = net(&[("eth0", 3048, 1524), ("eth1", 999999, 999999)]);
        assert_eq!(
            network_rate(&before, &with_new, 2.0),
            Some(NetworkRate {
                rx: 1024.0,
                tx: 512.0
            })
        );
        let removed = net(&[("eth0", 3048, 1524)]);
        let two_before = net(&[("eth0", 1000, 500), ("eth1", 1, 1)]);
        assert_eq!(
            network_rate(&two_before, &removed, 2.0),
            Some(NetworkRate {
                rx: 1024.0,
                tx: 512.0
            })
        );
        assert_eq!(network_rate(&before, &after, 0.0), None);
        assert_eq!(
            network_rate(&net(&[("eth0", 1, 1)]), &net(&[("eth1", 2, 2)]), 1.0),
            None
        );
    }

    #[test]
    fn reset_interfaces_are_skipped_without_hiding_healthy_peers() {
        let before = net(&[("eth0", 1000, 500), ("eth1", 100, 100)]);
        let after = net(&[("eth0", 500, 200), ("eth1", 300, 500)]);
        assert_eq!(
            network_rate(&before, &after, 2.0),
            Some(NetworkRate {
                rx: 100.0,
                tx: 200.0
            })
        );
        assert_eq!(
            network_rate(
                &net(&[("eth0", 1000, 500)]),
                &net(&[("eth0", 500, 200)]),
                1.0
            ),
            None
        );
    }

    #[test]
    fn stale_suspended_and_impossible_clock_deltas_are_unreliable() {
        assert!(rates_reliable(2.0, 2.0, 2.0));
        assert!(rates_reliable(20.0, 20.0, 2.0));
        assert!(!rates_reliable(21.0, 21.0, 2.0));
        assert!(rates_reliable(40.0, 40.0, 10.0));
        assert!(!rates_reliable(41.0, 41.0, 10.0));
        assert!(!rates_reliable(2.0, 30.0, 2.0));
        assert!(!rates_reliable(0.0, 0.0, 2.0));
        assert!(!rates_reliable(-1.0, 2.0, 2.0));
        assert!(!rates_reliable(f64::NAN, 1.0, 2.0));
        assert!(!rates_reliable(2.0, f64::NAN, 2.0));
        let before = net(&[("eth0", 1000, 500)]);
        let after = net(&[("eth0", 3048, 1524)]);
        assert_eq!(network_rate_between(&before, &after, 2.0, 30.0, 2.0), None);
        assert_eq!(
            network_rate_between(&before, &after, 2.0, 2.0, 2.0),
            Some(NetworkRate {
                rx: 1024.0,
                tx: 512.0
            })
        );
    }

    #[test]
    fn cpu_temperature_is_rounded_validated_and_prioritized() {
        assert_eq!(parse_temperature("54000\n"), Some(54));
        assert_eq!(parse_temperature("54600"), Some(55));
        assert_eq!(parse_temperature("149000"), Some(149));
        assert_eq!(parse_temperature("149500"), None);
        assert_eq!(parse_temperature("0"), None);
        assert_eq!(parse_temperature("200000"), None);
        assert_eq!(parse_temperature("on"), None);
        assert_eq!(
            pick_cpu_sensor(&[Some("acpitz\n"), Some("nvme\n"), Some("coretemp\n")]),
            Some(2)
        );
        assert_eq!(pick_cpu_sensor(&[None, Some("k10temp")]), Some(1));
        assert_eq!(
            pick_cpu_sensor(&[Some("acpitz"), Some("iwlwifi_1")]),
            Some(0)
        );
        assert_eq!(pick_cpu_sensor(&[Some("nvme"), None]), None);
    }

    #[test]
    fn fan_rpm_accepts_only_unsigned_whole_numbers() {
        assert_eq!(parse_fan_rpm("0\n"), Some(0));
        assert_eq!(parse_fan_rpm("1240\n"), Some(1240));
        assert_eq!(parse_fan_rpm(" 42 \n"), Some(42));
        for text in ["", " \n", "-1", "1.5", "fast", "1 2", "1,000"] {
            assert_eq!(parse_fan_rpm(text), None, "{text:?}");
        }
    }

    #[test]
    fn fan_ids_labels_and_json_keep_stable_identities() {
        assert_eq!(fan_id("hwmon0", 1), "hwmon0-fan1");
        assert_eq!(fan_id("hwmon12", 3), "hwmon12-fan3");
        assert_eq!(
            fan_label(" coretemp\n", "hwmon0", 1, Some(" CPU fan \n")),
            "CPU fan"
        );
        assert_eq!(
            fan_label(" coretemp\n", "hwmon0", 2, None),
            "coretemp fan 2"
        );
        assert_eq!(fan_label(" \n", "hwmon0", 2, Some(" ")), "hwmon0 fan 2");
        let reading = FanReading {
            id: fan_id("hwmon0", 1),
            label: "CPU fan".into(),
            rpm: Some(0),
        };
        assert_eq!(
            serde_json::to_value(reading).unwrap(),
            serde_json::json!({"id": "hwmon0-fan1", "label": "CPU fan", "rpm": 0})
        );
    }

    #[test]
    fn fan_metric_is_additive_and_stays_out_of_the_legacy_set() {
        assert_eq!(serde_json::to_string(&Metric::Fan).unwrap(), "\"fan\"");
        assert_eq!(
            serde_json::from_str::<Metric>("\"fan\"").unwrap(),
            Metric::Fan
        );
        assert!(!Metric::legacy_set().contains(&Metric::Fan));
        assert_eq!(Metric::LEGACY.len(), 11);
    }
}
