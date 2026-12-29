# Notchfolk Vitals — the machine's own pulse, in the island

**Status: implemented; focused automated checks pass, manual GNOME verification pending** | **Owner: Galih**

## Value and architecture

Vitals keeps the machine's CPU, memory, GPU, network, storage, temperature, battery and fan speeds in the island rather than in a separate top-bar extension. `notchfolkd` reads local `/proc`, `sysfs`, the root filesystem and read-only hwmon files, then publishes one JSON snapshot through `io.galyarderlabs.notchfolk.Vitals1`; the extension owns presentation and decides when sampling is needed. No network service, external system-monitor link or second sampler is involved.

Pure counter, memory, network and sensor-selection rules live in `notchfolk_core::vitals`. The daemon supplies timestamped readings and publishes results; the extension's `vitalsScale.js` owns formatting, warning levels and graph history.

## Demand-driven sampling

The daemon starts **disabled**. `Vitals1.SetConfig(string)` accepts:

```json
{"enabled": true, "interval_seconds": 2, "metrics": ["cpu", "memory", "temperature"]}
```

Only intervals **1, 2, 5 and 10 seconds** are valid. The twelve exact metric IDs, in contract order, are:

1. `cpu`
2. `memory`
3. `swap`
4. `temperature`
5. `network`
6. `disk`
7. `uptime`
8. `load`
9. `processes`
10. `cpu_frequency`
11. `gpu`
12. `fan`

An absent `metrics` member means the eleven legacy pre-fan metrics, in the order above through `gpu`; it does **not** enable `fan`. A present `metrics` member selects exactly those IDs. Unknown IDs, malformed JSON, another interval, or `enabled: true` with an empty array returns `InvalidArgs`. `enabled: false` stops every sampler, including when its valid `metrics` array is empty. A rejected configuration leaves the previous accepted configuration unchanged.

The controller enables sampling only while at least one consumer is actually visible and mapped on any display, and requests the union of what those consumers show:

| Visible consumer | Requested metrics |
|---|---|
| Active Vitals page | `disk`, `swap`, `load`, `processes`, `cpu_frequency` and `uptime` for the dashboard; `cpu` and `temperature` for an enabled CPU card; `gpu`, `memory` or `network` for their enabled cards; and `fan` when Fans is on |
| Home Vitals bars | `cpu`, `memory`, `temperature` |
| Home Vitals tiles | `cpu`, `memory`, `temperature`, `gpu`, `disk` |
| Closed island | `cpu` or `temperature`, according to `vitals-closed-island` |

Battery remains in the existing System state rather than becoming another selectable metric. `vitals-graphs` changes presentation and history, not the required metric set. With no visible consumer, the controller sends `enabled: false`. Page, visibility, mapping, mirror, Settings and daemon-restart changes recompute that union; disabling or destroying the extension cancels in-flight sampling.

Every accepted configuration change cancels in-flight work and resets CPU, network, GPU and temperature baselines plus fan discovery. Enabling takes a fresh baseline, and the first network rate is unavailable until a second timestamped sample exists. No polling runs while all consumers are absent.

Each snapshot's additive `sampled_metrics` array records which samplers actually ran; it is a freshness gate, not a claim that every reading is available. Consumers require both a fresh metric and a valid reading. An older daemon without `sampled_metrics` is treated as supplying the eleven legacy metrics, never `fan`.

## Page and Home

The Vitals header shows the host name, uptime, battery charge and the 1-, 5- and 15-minute load averages. **CPU** shows aggregate use, core count, temperature and frequency. **Memory** shows used/total bytes, a usage meter and a swap summary. **GPU** shows busy percent and frequency when reported. **Network** shows down/up rates and connection state.

CPU, GPU and network graphs retain timestamped samples for 60 seconds. Capacities are 60/30/12/6 points at 1/2/5/10 seconds. A gap **over** 60 seconds clears history. Invalid samples are omitted. Network graphs use the busiest recent rate with a **64 KiB/s floor**.

**Storage & System Status** groups Disk usage and free space, Swap usage and process count, and Cooling & Battery with fan readings, uptime and battery charge. CPU frequency appears there when the CPU card is turned off. The closed island can independently show CPU or temperature.

Home's default `bars` look keeps its compact CPU/memory meters and temperature. The opt-in `tiles` look (`vitals-card-look: "tiles"`) shows available readings in **CPU, GPU, Memory, Disk** order. Four readings use a 2×2 grid; three close up with the last across both columns; one or two use one column. Stale or unavailable readings are omitted. Tile-only minimum/preferred widths are 176/188 px on Standard and 200/208 px on Large; Bars keeps the regular card width. CPU, GPU and memory rings use warm/hot thresholds of 70%/90%, disk uses 75%/90%, and CPU heat uses raw Celsius thresholds of 80/95 °C even when the label shows Fahrenheit. Warm is `#ffb748` and hot is `#ff6961`. Tiles add no sampler and no fan tile.

Load cards use the same 70%/90% thresholds. Disk uses its own 75%/90% thresholds. Unavailable metric values appear as a dimmed dash.

## Read-only fans

When `fan` is selected, the daemon discovers `fan*_input` and optional `fan*_label` files below `/sys/class/hwmon` using only directory reads and file reads. It never invokes a shell, writes a PWM file or controls a fan. Each channel has a stable ID such as `hwmon0-fan1` and a trimmed readable label, falling back to the device name and channel.

Known channels persist across samples in deterministic ID order. A disappeared, unreadable or malformed channel remains known with `rpm: null`; discovery is retried on later samples and a reappearing channel resumes fresh readings. A duplicate ID rejects that discovery result rather than merging ambiguous channels. An integer zero is a real stopped fan and remains `0 RPM`; negative, fractional, missing and malformed inputs are unavailable, never coerced to zero.

The **Cooling & Battery** card shows up to three fans at once and scrolls when more are present. Each 24 px row shows the fan name, RPM and an optional sparkline. Rows are reused and reordered by stable ID. Every fan has an independent 60-second history with capacities 60/30/12/6 at 1/2/5/10 seconds; a gap over 60 seconds clears that history, invalid samples are omitted, and valid zeroes are recorded. Graphs use the recent peak with a **1,000 RPM floor**.

History is recorded only for a new sample while graphs are on and the page is active, visible and mapped. Hidden pages neither append nor prune history. Turning Fans off hides the section immediately, clears its histories, removes `fan` from subsequent requests and updates the page height. Turning graphs off or changing the interval clears fan histories as it does card histories.

## Reading and availability rules

| Reading | Source and rule | Unavailable when |
|---|---|---|
| CPU | Two `/proc/stat` reads 250 ms apart. Total includes user, nice, system, idle, iowait, irq, softirq and steal; idle is idle+iowait; guest time is not added twice. | Malformed/missing counters, mismatched samples, any backwards counter, zero total delta, or idle delta greater than total delta. |
| Memory | `MemTotal` and `MemAvailable` from `/proc/meminfo`, in bytes; used is total minus available, clamped to zero if available exceeds total. | Missing/malformed values or zero total. |
| Network | Per-interface `/proc/net/dev` counters over shared physical interfaces present in both samples. Loopback, container/bridge/tunnel/VPN/VLAN/virtual links and names containing `.` are excluded. New, removed and reset interfaces are skipped. | No shared usable interface, a counter reset on every candidate, non-positive elapsed time, wall-minus-monotonic elapsed over 5 seconds, or monotonic elapsed over `max(4 * interval, 20)` seconds. Rates use measured monotonic time. |
| CPU temperature | hwmon first, then thermal zones 0–15, re-probing after failed reads. Sensor priority: `coretemp`, `k10temp`, `zenpower`, `x86_pkg_temp`, `cpu_thermal`, `cpu-thermal`, `soc_thermal`, `cpuss0-thermal`, `acpitz`. | No prioritized sensor returns a rounded whole-degree reading from 1 through 149 °C. This is not a hottest-arbitrary-zone reading. |
| GPU | Existing source order: AMD busy percent, Intel idle/sleep counters, NVIDIA `nvidia-smi` when its driver and tool are present, then Intel frequency estimation. Busy/frequency readings are rounded; failed reads re-probe. | No supported source, malformed input, or a counter reset without a fresh baseline. An unsupported GPU is distinct from an idle GPU reporting 0%. Frequency remains optional. |
| Disk, swap and system status | Existing local daemon sources remain. | Missing/non-finite values, negative used values, or non-positive totals where a share is required. |
| Fans | Read-only hwmon `fan*_input` and `fan*_label`; stable IDs and persistent known channels as above. | The channel is known but its current input is missing, unreadable or malformed (`rpm: null`). `fans: []` instead means fan sampling ran and found no channels. |

The JSON retains the old numeric fields for compatibility and adds `cpu_available`, `network_available` and `sampled_metrics`. Their numeric zero placeholders are valid only when the corresponding availability flag is true and the metric is fresh. For older daemons without a flag, a finite numeric value remains supported. Memory requires a positive total and finite non-negative used value; temperature requires a finite value above zero; GPU percent must be finite, so numeric zero can correctly mean idle. UI code does not coerce `null` or malformed values with `Number(...)`.

`fans` is optional and additive. It is absent when fan sampling was not requested or the daemon does not support it; `fans: []` means it was requested and no channels were found; an entry `{id, label, rpm: null}` is known but currently unavailable. GPU percent and frequency remain independently nullable.

## Settings

Settings → Pages → Vitals provides:

| Key | Default | Purpose |
|---|---|---|
| `vitals-cpu` | `true` | Show the CPU card and request CPU/temperature for it |
| `vitals-memory` | `true` | Show the Memory card |
| `vitals-gpu` | `true` | Show the GPU card |
| `vitals-network` | `true` | Show the Network card |
| `vitals-graphs` | `true` | Show CPU, GPU, network and per-fan graphs and record their visible histories |
| `vitals-fan` | `true` | Show read-only per-fan RPM and request the `fan` metric on the full page |
| `vitals-card-look` | `bars` | Home Vitals presentation: existing `bars` or opt-in `tiles` |
| `vitals-sample-seconds` | `2` | Sampling interval: 1/2/5/10 seconds |
| `vitals-temperature-unit` | `C` | Celsius or Fahrenheit presentation |
| `vitals-closed-island` | `none` | No closed-island vital, CPU, or temperature |

The Isle migration maps System metric/graph/interval/shortcut keys to these Vitals keys without inventing a master `system-enabled` equivalent. See `docs/migrate-from-isle.md` and the D-Bus contract in `docs/dbus-api.md`.

## Boundaries

Vitals is not a process manager, fan controller or alert engine. It adds no kill buttons, per-process rows, threshold notifications, fan alerts, PWM writes or external monitor dependency. Notchfolk Vitals remains the only monitoring backend: this work does not import a second System Monitor page or JavaScript sampler. The existing battery alerts and MCP tools remain separate; this port does not add a new MCP data flow. Actual GNOME rendering, physical fan labels/RPM, GPU behavior, multi-display lifecycle and GNOME 46/newest Shell matrices still require manual verification.
