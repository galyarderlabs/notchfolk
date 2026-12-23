<div align="center">

![Notchfolk — a little world in your notch](docs/images/banner.png)

A little world in your desktop notch.
Hover it and it springs open: music, calls, timer, calendar, weather, and your AI agents through a built-in MCP server.

[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or--later-blue.svg)](LICENSE)
![GNOME Shell 46–51](https://img.shields.io/badge/GNOME%20Shell-46%E2%80%9351-4a86cf.svg)
![Rust 1.92+](https://img.shields.io/badge/Rust-1.92%2B-orange.svg)
[![MCP Enabled](https://img.shields.io/badge/MCP-Enabled-8A2BE2.svg)](https://modelcontextprotocol.io)
[![Voice](https://img.shields.io/badge/Voice-Cloud%20or%20Local%20Whisper-success.svg)](https://github.com/ggerganov/whisper.cpp)
[![Sponsor](https://img.shields.io/badge/sponsor-support-ff69b4?logo=githubsponsors)](https://github.com/sponsors/galyarderlabs)

<table>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/pill.png?v=20261223" alt="The closed island as a floating pill: avatar, time, mascot, date, signal, with a separate activity pill beside it" width="100%"><br>Pill<br>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/notch.png?v=20261223" alt="The closed island as a notch attached to the top edge: avatar, time, mascot, date, signal" width="100%"><br>Notch<br>
</td>
</tr>
</table>

</div>

## Features

<table>
<tr>
<td colspan="2" valign="top" align="center">
<img src="docs/images/home.png" alt="Home: music, notifications, timer, calendar and vitals cards in the glass island" width="100%"><br>
<b>Home.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/hello.png?v=20261223" alt="The glass pill saying hello in script lettering, its greeting on login" width="100%"><br>
<b>Hello greeting.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/music.png?v=20261223" alt="Music page: Kenangan Terindah by SAMSONS at 0:33, with Karaoke" width="100%"><br>
<b>Music.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/lyrics.png?v=20261223" alt="Synced lyrics: the line being sung large and bright, Versace on the Floor by Bruno Mars" width="100%"><br>
<b>Synced lyrics.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/call.png?v=20261223" alt="A Telegram voice call in the island: 0:11, with Mute and Open call" width="100%"><br>
<b>Calls.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/timer.png?v=20261223" alt="Timer page: the focus ring at 49:20, round 1 of 4, 15 min break next, with Reset, Pause and More" width="100%"><br>
<img src="docs/images/timer-more.png" alt="Timer More: 25/5, 50/10 and 90/15 presets plus Custom work, break, long break and sessions, with auto-start breaks and focus" width="100%"><br>
<b>Timer.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/reminders.png?v=20261223" alt="Reminders page: 0/1 tasks completed, with Add task and Edit" width="100%"><br>
<b>Reminders.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/weather.png?v=20261223" alt="Weather page: Bogor at 27.0 °C with light rain, hourly temperature chart, five-day forecast and a recent earthquake" width="100%"><br>
<b>Weather.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/router.png?v=20261223" alt="Router: 193 requests, 1.7M / 19K tokens, $0.16 estimated cost, connected" width="100%"><br>
<b>Router.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/calendar.png?v=20261223" alt="Calendar: December 2026 beside today, 23 December, with an add-event field and no events" width="100%"><br>
<b>Calendar.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/notifications.png?v=20261223" alt="Notifications: no notifications, you're all caught up" width="100%"><br>
<b>Notifications.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/ai-agents.png" alt="AI agents: chatting with Notchfolk, the assistant built into your desktop's top bar" width="100%"><br>
<b>AI agents.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/terminal.png" alt="Terminal page: the shell running notchfolkd --doctor, reporting version 1.5.0, the service running, and the voice assistant runtimes" width="100%"><br>
<b>Terminal.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/voice.png?v=20261223" alt="Voice assistant: the island getting ready, with History" width="100%"><br>
<b>Voice assistant.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/vitals.png?v=20261223" alt="Vitals page: CPU 8%, memory 47%, GPU 25%, network, and disk, swap, load and uptime below" width="100%"><br>
<b>Vitals.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/clipboard.png" alt="Shelf: clipboard history of images, with their sizes" width="100%"><br>
<b>Shelf.</b><br>Clipboard history
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/files.png" alt="The files tray: 13 of 14 files, click to copy or drag into any app" width="100%"><br>
<b>Files tray.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/phone.png?v=20261223" alt="Shelf on your phone: scan the QR code with your phone, with an open Wi-Fi warning, Stop and Copy link" width="100%"><br>
<b>Shelf on your phone.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/devices.png" alt="Devices: galyarder connected via GSConnect, battery 50%, not charging, with Ring phone and Send clipboard" width="100%"><br>
<b>Devices.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/usage.png" alt="AI usage: Claude Max, 5 hours 42% (resets in 2h 18m), Week 18% (resets in 4d)" width="100%"><br>
<b>AI usage.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/approvals.png?v=20261223" alt="Approvals: asked to install VLC, checks done, sudo pacman command shown, needs your password, with Deny and Run" width="100%"><br>
<b>Approvals.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/apps.png" alt="App usage: Firefox 1h 36m today, then ChatGPT, Muse and Files" width="100%"><br>
<b>App usage.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/glass.png" alt="App usage in the glass island: Ghostty 2h 54m today, the desktop behind it showing through, blurred" width="100%"><br>
<b>Glass.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/water.png" alt="Water: 0.8 of 2.0 L today, with the intake chart" width="100%"><br>
<b>Water.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/prayer.png" alt="Prayer: Isya next at 19:04 in 42 minutes, with the day's prayer times on a sun arc" width="100%"><br>
<b>Prayer.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/calories.png" alt="Calories: today's intake 650 of 2,000 kcal, with a meal logged" width="100%"><br>
<b>Everyday tools.</b><br>Calories
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/bot-looks.png" alt="The assistant mascot in different shapes and colours, with matching glows" width="100%"><br>
<b>A bot of your own.</b><br>25 shapes and Natural colours
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/prayer-alert.png" alt="Prayer alert: Dzuhur, it's time to pray in Bogor, 11:36" width="100%"><br>
<b>Alerts.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/karaoke.png" alt="Karaoke in the closed island: the line being sung centred between the cover and the wave" width="100%"><br>
<b>Karaoke.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/conversation.png" alt="Chatting with the AI: it remembers the unfinished filmcraft build after four hours" width="100%"><br>
<b>Speak or type, and talk it through.</b><br>Conversation
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/camera.png" alt="Camera page: live preview in the island with photo and record buttons and the last shot thumbnail" width="100%"><br>
<b>Camera.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/more-ais-hermes.png" alt="Hermes Agent selected, with its endpoint at 100.85.83.76:8642/v1" width="100%"><br>
<b>More AIs.</b><br>Hermes Agent
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/chat-history.png" alt="Chat history: past conversations with their message counts, New chat and Conversation" width="100%"><br>
<b>Chat history.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/mcp-world.png" alt="The world: camofox browser backend, CDP port 9222, Hindsight endpoint, skill trees, OfficeCLI path" width="100%"><br>
<b>MCP server.</b><br>The world
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/more-ais.png" alt="The AI picker: OpenAI-compatible API selected, with the provider list open — Automatic, Claude Code, Codex, Hermes Agent, Oh My Pi, opencode, Antigravity" width="100%"><br>
<b>The AI picker.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/more-ais-compatible.png" alt="OpenAI-compatible API selected, with model claude-mythos-5" width="100%"><br>
<b>OpenAI-compatible API.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/router-settings.png" alt="Router settings: Remote connection to router.niyatna.com, Compatible proxy API key saved in GNOME Keyring, Last 7 days period, Show on the notch on, connected" width="100%"><br>
<b>Router settings.</b>
</td>
</tr>
<tr>
<td width="50%" valign="top" align="center">
<img src="docs/images/mcp-settings.png" alt="MCP settings: External AI agents, service running on 127.0.0.1:8765/mcp, client key folky with write scopes" width="100%"><br>
<b>MCP settings.</b>
</td>
<td width="50%" valign="top" align="center">
<img src="docs/images/mcp-access-remote.png" alt="MCP settings: Access scopes with Read access and Write actions off, Remote access via Cloudflare Tunnel with public hostname" width="100%"><br>
<b>MCP access.</b>
</td>
</tr>
</table>

### Current desktop surfaces

- **Look, bar, and dock:** Crystal and Clear Glass, reduced-size blur, optional Blur My Shell and overview blur, a standalone island with native Quick Settings, configurable top-bar items and menus, and an opt-in dock with Trash, running indicators, and magnification.
- **Motion and levels:** configurable 0.25–1 s opening motion (0.55 s by default), growth-linked fades and slides that keep pace, live volume changes, and Volume/Brightness levels on the lock screen.
- **Closed island and Home:** split activity pills, an optional date beside every activity, clickable status icons, a closed timer dial, crossed-out DND, and balanced two-row Home cards.
- **Pages:** redesigned Timer, Calendar, Call, Devices, Notifications, Apps, Clipboard, and Vitals; vertical Clipboard with independent keyboard/mouse paste; cached cover retry and visible-only cava visualizations.
- **Settings:** nine purpose-built pages with a Notchfolk About header, optional GNOME clock preservation, and bounded previews that cover every public setting explicitly.
- **Installation:** the regular user installer plus a local-checkout Nix flake with NixOS and Home Manager modules.

## Usage

Rest the pointer on the notch to open the island. Every gesture, shortcut
and page is in the [usage guide](docs/usage.md).

## Requirements

- **GNOME Shell 46 to 51** (Ubuntu 24.04 to 26.10, Fedora 40 to 45,
  Debian 13, …), on a 64-bit Intel or AMD PC (x86_64). Check with
  `gnome-shell --version`.
- `curl`, which most systems have (if not: `sudo apt install curl`). Install
  Notchfolk as yourself, not with `sudo`.
- For the Terminal page: `tmux` and GTK 4's VTE runtime
  (`sudo apt install tmux libvte-2.91-gtk4-0` on Ubuntu).
- For the voice assistant (optional): a microphone and
  one of Claude Code, Codex, Grok, Hermes, Oh My Pi, opencode, Mistral Vibe,
  Antigravity, or an OpenAI-compatible endpoint signed in (Codex and the npm
  install of Claude Code need Node.js 18 or newer); see
  [assistant guide](docs/assistant.md). To have the answers spoken aloud, `ffmpeg`
  (`sudo pacman -S ffmpeg`, `sudo apt install ffmpeg`), which turns the router's audio
  into what `pw-play` plays.

## Installation

1. Run this in a terminal:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/galyarderlabs/notchfolk/main/get.sh | bash
   ```

2. **Log out and back in**: GNOME Shell on Wayland only loads a new
   extension at login (on GNOME 46 to 48 with X11, press Alt+F2, type `r`
   and press Enter instead).

That's all. The script downloads the latest release, checks it, and installs
it for your user only: no root, no compiler and no cloning needed. Run the
same command again to update; your settings stay as you set them.

The [installation guide](docs/install.md) goes through it step by step, with
updating, uninstalling, installing offline and what to do if the island does
not appear.

> [!NOTE]
> The installer never changes other extensions. When one would fight with
> the island (Blur my Shell's top bar blur, or an extension that takes the
> same place in the top bar), it says so and how to turn that off. Notchfolk's
> look is the same on every desktop: a slim top bar with no colour of its
> own, and the island as a black notch.

## Troubleshooting

**A Bluetooth headset shows "No battery info".** Notchfolk reads the battery
from BlueZ, and many headsets (Sony WH-1000XM series, for one) only report it
over the hands-free profile. If your PipeWire setup limits Bluetooth roles to
`a2dp_source`, that profile is off and BlueZ has no battery to give. Check with
`busctl --system introspect org.bluez /org/bluez/hci0/dev_XX_XX_XX_XX_XX_XX | grep Battery`
(use your headset's address). If nothing prints, add the gateway roles in
`~/.config/wireplumber/wireplumber.conf.d/51-bt-roles.conf`:

```ini
monitor.bluez.properties = {
  bluez5.roles = [ a2dp_source hfp_ag hsp_ag ]
}
```

Then run `systemctl --user restart wireplumber` and reconnect the headset. The
headset roles (`hfp_hf`, `hsp_hs`) do not help here: the headset is the
hands-free unit, so the computer must be the gateway. With the profile on, an
app that opens the microphone may switch the headset to its call profile; turn
that off with `wpctl settings bluetooth.autoswitch-to-headset-profile false`.

## Documentation

- [Usage and settings](docs/usage.md) — every gesture and shortcut, the
  Settings pages, troubleshooting and uninstalling
- [Assistant guide](docs/assistant.md) — the voice assistant, the AIs it
  runs (Claude Code, Codex, Grok, Hermes, Oh My Pi, opencode, Mistral Vibe, Antigravity),
  agent approvals and AI plan usage
- [Installation guide](docs/install.md) — step by step, packages, AUR,
  offline install and other ways to install
- [NixOS and Home Manager](NIXOS.md) — the flake, declarative modules,
  updating and removal
- [MCP server](docs/mcp.md) — the optional MCP server and its permissions
- [Data and network](docs/data-and-network.md) — what is kept where and what
  leaves your computer; also [SECURITY.md](SECURITY.md)
- [How it works](docs/how-it-works.md) — the moving parts, D-Bus interfaces
  ([dbus-api.md](docs/dbus-api.md)) and resource usage

## Contributing

Bug reports, ideas and pull requests are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md) for how to build, test and send changes,
and [CHANGELOG.md](CHANGELOG.md) for what changed. Everyone taking part
follows the [Code of Conduct](CODE_OF_CONDUCT.md); please report security
problems privately as described in [SECURITY.md](SECURITY.md).

## Support

Notchfolk is free and always will be. If it makes your desktop nicer, you can
[sponsor Galyarder Labs on GitHub](https://github.com/sponsors/galyarderlabs).
A star, a bug report or telling a friend helps just as much.

## License

Notchfolk is a modified version of [Isle](https://github.com/zickrian/isle) by
zickrian, used under GPL-3.0-or-later. Copyright © 2026 zickrian for the
upstream work; Copyright © 2026 Galyarder Labs for the modifications — both
published under the same licence.

Notchfolk is free software: you can redistribute it and/or modify it under the
terms of the [GNU General Public License](LICENSE) as published by the Free
Software Foundation, either version 3 of the License, or (at your option) any
later version. It is distributed in the hope that it will be useful, but
WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
FITNESS FOR A PARTICULAR PURPOSE. See the [GNU General Public License](LICENSE)
for more details.

The bundled [Inter](https://rsms.me/inter/) typeface (`data/fonts`) is under
the [SIL Open Font License 1.1](data/fonts/Inter-LICENSE.txt). Lyrics come
from [LRCLIB](https://lrclib.net). The Claude and OpenAI logos on the AI usage page
come from [Simple Icons](https://simpleicons.org) (CC0); they are trademarks of
Anthropic and OpenAI, shown only to name their plans. The assistant's face
takes its expressions from [bloub](https://github.com/jeremy-prt/bloub) by
Jérémy Perret, under the MIT License
([notice](gnome-extension/NOTICE-bloub.txt)). The calendar icon takes its shape
from [Lucide](https://lucide.dev)'s "calendar-days", under the ISC License
([notice](gnome-extension/NOTICE-lucide.txt)). Crystal's shader includes
[webgl-noise](https://github.com/ashima/webgl-noise) under the MIT License and
GPL-licensed effects attributed to Blur My Shell
([notice](gnome-extension/NOTICE-crystal.txt)).

---

<div align="center">

[![Give Notchfolk a star](docs/images/footer.png)](https://github.com/galyarderlabs/notchfolk)

</div>


