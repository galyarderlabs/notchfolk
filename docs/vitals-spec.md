# Notchfolk Vitals — the machine's own pulse, in the island

**Status: implemented; automated checks pass, manual GNOME verification pending** | **Owner: Galih**

## Value and architecture

Vitals keeps the machine's CPU, memory, GPU, network, storage, temperature and battery in the island rather than in a separate top-bar extension. `notchfolkd` reads local `/proc` and `sysfs` files and publishes one JSON snapshot through `io.galyarderlabs.notchfolk.Vitals1`; the extension owns presentation and decides when sampling is needed. No network service, external system-monitor link or second sampler is involved.

Pure counter, memory, network and sensor-selection rules live in `notchfolk_core::vitals`. The daemon supplies timestamped readings and publishes results; the extension's `vitalsScale.js` owns formatting, warning levels and graph history.

## Demand-driven sampling

The daemon starts **disabled**. `Vitals1.SetConfig(string)` accepts:

```json
{"enabled": true, "interval_seconds": 2}
```

Only intervals **1, 2, 5 and 10 seconds** are valid; malformed JSON or another interval returns `InvalidArgs`. The controller enables sampling while at least one consumer is actually visible and mapped on any display:

- the active Vitals page;
- a Home page showing its Vitals card;
- the closed island when `vitals-closed-island` is not `none`.

Page, visibility, mapping, mirror, settings and daemon-restart changes recompute the OR of those consumers. Disabling or destroying the extension cancels in-flight sampling. Every configuration change resets CPU, network, GPU and temperature baselines; enabling takes a fresh baseline, and the first network rate is unavailable until a second timestamped sample exists. No polling runs while all consumers are absent.

## Page and Home

The Vitals page has four cards—**CPU, Memory, GPU and Network**—with a large figure, a detail line and an optional graph. CPU shows aggregate use, core count and CPU temperature; Memory shows used/total bytes; GPU shows busy percent and frequency when reported; Network shows down/up rates. Graphs retain timestamped samples for 60 seconds: capacities are 60/30/12/6 points at 1/2/5/10 seconds. A gap **over** 60 seconds clears history; invalid samples are omitted rather than recorded as zero. Network graphs use the busiest recent rate with a **64 KiB/s floor**.

Notchfolk-only capabilities remain under **More**: disk, swap, load averages, process count, CPU frequency, uptime and battery. The closed island can independently show CPU or temperature. Home keeps its compact CPU/memory meters and temperature, using the same availability rules; it does not start a sampler of its own.

Load cards use warm/hot thresholds of 70%/90%; CPU temperature uses 80/95 °C. Existing storage and More-temperature thresholds remain separate. Unavailable readings are dimmed and shown as a dash, never as plausible zeroes.

## Reading and availability rules

| Reading | Source and rule | Unavailable when |
|---|---|---|
| CPU | Two `/proc/stat` reads 250 ms apart. Total includes user, nice, system, idle, iowait, irq, softirq and steal; idle is idle+iowait; guest time is not added twice. | Malformed/missing counters, mismatched samples, any backwards counter, zero total delta, or idle delta greater than total delta. |
| Memory | `MemTotal` and `MemAvailable` from `/proc/meminfo`, in bytes; used is total minus available, clamped to zero if available exceeds total. | Missing/malformed values or zero total. |
| Network | Per-interface `/proc/net/dev` counters over shared physical interfaces present in both samples. Loopback, container/bridge/tunnel/VPN/VLAN/virtual links and names containing `.` are excluded. New, removed and reset interfaces are skipped. | No shared usable interface, a counter reset on every candidate, non-positive elapsed time, wall-minus-monotonic elapsed over 5 seconds, or monotonic elapsed over `max(4 * interval, 20)` seconds. Rates use measured monotonic time. |
| CPU temperature | hwmon first, then thermal zones 0–15, re-probing after failed reads. Sensor priority: `coretemp`, `k10temp`, `zenpower`, `x86_pkg_temp`, `cpu_thermal`, `cpu-thermal`, `soc_thermal`, `cpuss0-thermal`, `acpitz`. | No prioritized sensor returns a rounded whole-degree reading from 1 through 149 °C. This is not a hottest-arbitrary-zone reading. |
| GPU | Existing source order: AMD busy percent, Intel idle/sleep counters, NVIDIA `nvidia-smi` when its driver and tool are present, then Intel frequency estimation. Busy/frequency readings are rounded; failed reads re-probe. | No supported source, malformed input, or a counter reset without a fresh baseline. An unsupported GPU is distinct from an idle GPU reporting 0%. Frequency remains optional. |
| Disk, swap and More | Existing local daemon sources remain. | Missing/non-finite values, negative used values, or non-positive totals where a share is required. |

The JSON adds `cpu_available` and `network_available` while retaining the old numeric fields for compatibility. Their numeric zero placeholders are valid only when the corresponding flag is true. For older daemons without a flag, a finite numeric value remains supported. Memory requires a positive total and finite non-negative used value; temperature requires a finite value above zero; GPU percent must be finite, so numeric zero can correctly mean idle. UI code does not coerce `null` or malformed values with `Number(...)`.

## Settings

Settings → Pages → Vitals provides:

| Key | Default | Purpose |
|---|---|---|
| `vitals-cpu` | `true` | Show the CPU card |
| `vitals-memory` | `true` | Show the Memory card |
| `vitals-gpu` | `true` | Show the GPU card |
| `vitals-network` | `true` | Show the Network card |
| `vitals-graphs` | `true` | Show card graphs |
| `vitals-sample-seconds` | `2` | Sampling interval: 1/2/5/10 seconds |
| `vitals-temperature-unit` | `C` | Celsius or Fahrenheit presentation |
| `vitals-closed-island` | `none` | No closed-island vital, CPU, or temperature |

The Isle migration maps System metric/graph/interval/shortcut keys to these Vitals keys without inventing a master `system-enabled` equivalent. See `docs/migrate-from-isle.md` and the D-Bus contract in `docs/dbus-api.md`.

## Boundaries

Vitals is not a process manager or alert engine. It adds no kill buttons, per-process rows, threshold notifications or external monitor dependency. The existing battery alerts and MCP tools remain separate; this port does not add a new MCP data flow. Actual GNOME rendering, graphs, sensor/GPU hardware, multi-display lifecycle and GNOME 46/newest Shell matrices still require manual verification.
