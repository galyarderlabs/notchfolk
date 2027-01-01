# How Notchfolk works

The moving parts, and what they cost. The D-Bus interfaces are documented separately in [dbus-api.md](dbus-api.md).

## How it works

```
┌────────────────── notchfolkd (Rust) ──────────────────┐
│ MPRIS · lyrics · timer · tasks · calendar · shelf│
│ UPower · NetworkManager · BlueZ                  │
│ voice assistant · AI usage · AI agents · meetings│
│            exposed on D-Bus (zbus)               │
└────────────────────────┬─────────────────────────┘
           ┌─────────────┴──────────────┐
  GNOME Shell extension (JS)      notchfolk-shelf (Rust, GTK 4)
  draws the island and its        drag-and-drop window laid
  animations                      over the files tray
```

GNOME Shell extensions are written in JavaScript, and on Wayland only the
shell can draw into the top bar. So the extension only draws, and everything
else lives in Rust behind a D-Bus API.

| Path | Contents |
|---|---|
| `crates/notchfolk-core` | Platform-independent logic: LRC parsing, track-title clean-up, Pomodoro, tasks, calendar, shelf, clipboard history. Unit tested. |
| `crates/notchfolk-daemon` | `notchfolkd`, the D-Bus service; `src/assistant` is the voice assistant (speech, the three AIs, the agent loop, its tools), `src/usage.rs` the AI usage, `src/agents` the AI agents' hooks, `src/meeting.rs` meeting links, `src/updates.rs` the look for new versions, and `src/caller.rs` who may call what. |
| `crates/notchfolk-shelf` | `notchfolk-shelf`, the files tray's drag-and-drop window. |
| `crates/notchfolk-whisper` | `notchfolk-whisper`, the voice assistant's speech recognition: whisper.cpp, on the GPU through Vulkan or on the processor. |
| `gnome-extension` | The GNOME Shell extension; `src/actionRules.js` holds the assistant's rules that need no GNOME, so they are tested anywhere. |
| `tests/extension` | Tests of the extension's GNOME-free parts (`node --test`, and `gjs -m` for those that use GLib). |
| `data` | systemd and D-Bus activation files, and the Inter typeface. |
| `scripts` | `setup-voice.sh` (installed as `notchfolk-setup-voice`), `notchfolk-charge-limit`, and `package.sh`, which makes a release. |
| `docs/product-spec.md` | How the island looks and behaves: sizes, motion, pages, alerts. |
| `docs/dbus-api.md` | The D-Bus interfaces of `notchfolkd` and `notchfolk-shelf`. |

The daemon samples the machine's vitals only while a visible consumer needs them,
at the configured 1/2/5/10-second interval. `Vitals1.SetConfig` selects from twelve
metrics — CPU, memory, swap, temperature, network, disk, uptime, load, processes,
CPU frequency, GPU and fans — and each snapshot's `sampled_metrics` says which
samplers ran. Readings come from `/proc`, `sysfs`, the root filesystem and read-only
hwmon fan inputs, then share one D-Bus JSON snapshot with the Vitals page, optional
Home bars/tiles and closed-island vital. Home adds no sampler, fan discovery never
writes PWM, and no visible consumer means no polling.

## Resource usage

On a Fedora 45 headless VM with GNOME Shell 51.2, commit
`0c2768c73` of the extension and the v1.14.1 daemon, each idle
configuration was sampled once per second for 90 seconds. CPU is a
percentage of one core and memory is median RSS.

| Session | Shell RSS | Shell CPU | Daemon RSS | Daemon CPU |
|---|---:|---:|---:|---:|
| Plain GNOME | 352.6 MiB | 0.51% | — | — |
| Notchfolk, widgets off | 459.4 MiB | 1.52% | 10.9 MiB | 0.00% |
| Notchfolk, five Crystal widgets | 482.5 MiB | 2.56% | 10.9 MiB | 0.02% |

The Shell differences of roughly 107 MiB and 130 MiB cover the entire
enabled Notchfolk desktop, including its bar, Dock, Control Center, and
island. They are single-session comparisons, and vary by GNOME version,
hardware, desktop configuration, and running features. The VM had no GPU
render node. Longer repeated measurements on a physical desktop are
needed before estimating typical overhead.

A short follow-up on extension commit `b99fc5070` toggled features in one
GNOME 51.2 Shell process. Over 15 seconds, Shell CPU was 1.53% with five
widgets and 0.00% after turning them off. These samples point to the widget
stack as a place to investigate. Later samples overlapped a site build and
are unsuitable for attributing costs to Dock or Control Center. RSS did not
fall reliably after toggling, so these samples do not isolate per-feature RAM.

The analog Clock requests an update each second while mapped. Crystal Dock
glass synchronizes during Shell frames while attached. Both are candidates for
profiling alongside the other widget rendering and data refresh paths.
Their individual CPU cost has not been measured.

The optional MCP server previously measured about 103 MB resident idle
and 105 MB while serving an agent in a separate Python 3.12 VM test.

The following disk sizes and animation figures were measured for v1.0.0
on Ubuntu 24.04 with GNOME 46 and are retained as historical results.

| On disk | Size |
|---|---|
| Programs (`notchfolkd` 6.8 MB, `notchfolk-shelf` 0.7 MB) | 7.5 MB |
| Speech recognition (`notchfolk-whisper` 29 MB, most of it GPU code; the `small` model 265 MB), only once set up | 294 MB |
| Extension | 0.8 MB |
| Inter typeface | 0.9 MB |
| Cache (`~/.cache/notchfolk`) | about 100 KB per song's cover and 6 KB per lyrics |

In that historical test, over 40 openings, page changes, lyrics and alerts, 99.8% of frames came in time for 60 Hz. Current idle frame activity has not been measured. The clock wakes once a minute, lyrics exactly when the
next line starts, and pages only tick while they are open; only while the
music page shows does Notchfolk ask the player where it is, once a second. The call preview
reuses the window's picture already on the graphics card, so it costs about
nothing, and only exists while the Call page is open; Notchfolk never opens the
camera or the microphone itself.
