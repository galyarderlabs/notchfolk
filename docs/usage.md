# Using Notchfolk

This guide covers everyday use, the settings, troubleshooting and uninstalling. For installing, see the [installation guide](install.md); for the README, [go up](../README.md).

## Usage

| Do this | To |
|---|---|
| Rest the pointer on the notch | Open the island (or click it, if Settings say so) |
| Click a tab, or scroll or swipe over the tabs | Switch pages (scrolling a page's own content never does) |
| Move the pointer away, or press Esc | Close it |
| Click the notch | Open it now; on an alert, open what it is about |
| Middle-click the notch | Play or pause |
| Rest the pointer on an alert | Keep it until the pointer leaves |
| Swipe up or down on an alert (touchpad) | Put it away, or open it |
| Right-click the notch | Put an alert away; else bring the call, or the music player, to the front |
| Super+V | Open the clipboard history with search ready; Enter pastes |
| Drag a file towards the notch | Open the files tray to drop it |
| Super+I | Ask the voice assistant; press again to finish speaking, or after an answer to ask more. Start typing (or click the keyboard) to type the request instead |
| Enter or Esc on the assistant's card | Run or Deny the command it shows |

The island reopens on the page you picked last (for five minutes), or on
what is live: a call, unseen notifications, music, a running timer. With two
music players running, the music page shows the other one's icon to switch
to it.

While a window is fullscreen (a video, a game), the island stays out of the
way: alerts, notifications and reminders wait and show once it is gone, and
a burst of notifications comes as one ("6 new notifications"), each still
unread in the list. A reminder stays until you are back at the computer.
While you share or record the screen, alerts leave out what notifications
say, and the clipboard history stays hidden. If Notchfolk's background service
stops, a warning shows in the closed island; click it to start it again.

### What each page does

The gestures in the table above work everywhere. What each page does, in the same order as the Features in the README:

**Music.**
Your music in the island — cover, scrubber and controls.

| Do this | To |
|---|---|
| Play from Spotify, YouTube in your browser, or any MPRIS player | Cover, scrubber and controls, with the playing app's icon on the cover |
| Click the other player's icon | Switch players, with two music players running |

**Synced lyrics.**
The line being sung, large and bright.

| Do this | To |
|---|---|
| Turn on lyrics online | Lyrics load from LRCLIB while songs play |
| Click a line | Jump to it |
| Play a song LRCLIB does not know | Shows "No lyrics found" |

**Calls.**
Your calls in the island.

| Do this | To |
|---|---|
| Take a call in WhatsApp, Telegram, Zoom, Meet or a browser call page | A green phone in the closed island, the call's length on the Call page |
| Open the call | Watch it live while you work elsewhere, mute, or jump back to the call |

**Timer.**
A Pomodoro timer with breaks and Do Not Disturb while you focus.

| Do this | To |
|---|---|
| Type or step with − and + | Set the work and break lengths (locked from Start until Reset) |
| Press Start | The timer runs; Do Not Disturb stays on while you focus |
| Glance at the closed island | The time left stays there; beside a song or a call it shows as a small ring |

**Reminders.**
Tasks that clear themselves at midnight.

| Do this | To |
|---|---|
| Add a task | It joins the list, with the number still open beside it |
| Rename in place | Change a task's title |
| Tick a task | Finish it — done ones clear at midnight |

**Installs and fixes things.**
Ask it to install or fix something on your Linux.

| Do this | To |
|---|---|
| Say "Install LibreOffice" or "pasang codex" | It checks what your Linux has, searches the web when unsure, and shows the one command it wants to run, with what to know first |
| Press Run | It runs in the background while you carry on |
| Press Deny | It does not run |
| Wait for the answer | The assistant checks it worked before saying so |

**Weather.**
Your city's weather and the week ahead.

| Do this | To |
|---|---|
| Choose a city in Settings, or follow the GNOME World Clock | The forecast for that city, or the one nearest your time zone |
| Set the temperature's unit | Auto, Celsius or Fahrenheit |
| Open the page | Current conditions, humidity, wind, sunrise and sunset, an hourly curve colored by each forecast condition, and the five-day forecast |
| Look for earthquakes | Nearby ones from BMKG in Indonesia and USGS elsewhere; USGS fills in when BMKG has no nearby recent event |

**Calendar.**
The month beside the chosen day's events.

| Do this | To |
|---|---|
| Connect your desktop calendars | Google and others through Online Accounts |
| Type "Dinner 8:00 pm" | Add an event in one line |
| Wait 5 minutes before | A reminder, with Join for Meet, Zoom, Teams or Webex |
| Look underneath | World clocks |

**Notifications.**
GNOME's notifications as a plain list.

| Do this | To |
|---|---|
| Open the list | Newest first, with their buttons under the pointer |
| Press Clear | Clear the list |

**Voice assistant.**
Press Super+I and ask, in English or Indonesian.

| Do this | To |
|---|---|
| Press Super+I again | Finish speaking, or after an answer, ask more |
| Ask for something with several steps | It is done one step after another, each step checked |
| Pick the AI in Settings | Claude Code, Codex, Grok, Hermes, Oh My Pi, opencode, Mistral Vibe or Antigravity answers |

**Shelf.**
Clipboard, files and your phone, in the island.

| Do this | To |
|---|---|
| Search, filter, pin | Find text, links, images and files you copied |
| Drag a file out of the tray, or click it | Drop it into any app, or copy it |
| Scan the QR | Save shelf files on your phone or send files back, in the browser, same Wi-Fi, nothing through the internet |
| Ring phone, Send clipboard | Reach your GSConnect phone from the Devices image |

**Speak or type, and talk it through.**
The conversation is the chat itself.

| Do this | To |
|---|---|
| Type in Ask anything at the bottom | Keep talking |
| Pick a past conversation | Reopen it, with its message count beside it |
| Press + New chat | Start a new one |

**A bot of your own.**
Eight shapes, eleven colours, one glow to match.

| Do this | To |
|---|---|
| Pick a shape in Settings | From a circle to a cloud or a ghost |
| Pick a colour, or your own | The glow round the island matches it |
| Open the live preview | See the bot before you pick it |

**AI usage.**
How much of your AI plan limits is used — Claude, ChatGPT (as Codex saw it), Grok, Antigravity, OpenCode Go and
Qwen Code.

| Do this | To |
|---|---|
| Open the page | One plan at a time with its logo, a bar per limit and when each resets |
| Scroll or click the dots | Switch plans |
| Choose plans in Settings | Only those plans show; only plans you're signed in to show at all. Antigravity, OpenCode and Qwen Code are off until you turn them on |
| Move the plans in Settings → AI Usage → Order | Change which plan comes first |
| Watch for the warning | One comes as a limit nears its end |

**Alerts.**
Everything that needs you, in one place instead of the middle of the screen.

| Do this | To |
|---|---|
| Wait for an alert | Volume, brightness, Caps Lock, charging, low battery, Bluetooth battery, going offline, reminders, meetings about to start, AI plan limits and GNOME notifications with their buttons |
| Hold the pointer on one | Keep it |
| Press × or swipe up | Put it away |
| Switch each alert on or off in Settings | Only those alerts show |

Volume follows GNOME's slider, Sound settings, other apps, and headset buttons.
While the screen is locked, Volume and Brightness alone can show in Notchfolk's
black pill 6 px from the main display's top when **Replace OSD** is on; unlocking
restores the normal island owner and theme. Other displays and notification
holding keep their existing behavior.

**AI agents.**
Answer agent permission requests from the island.

| Do this | To |
|---|---|
| Press Deny | It does not run |
| Press Allow | It runs once |
| Press Always (Claude Code) | Always allow it |
| Wait for the island | When one is done, it says what it did |
| Turn off **Codex permission cards** | New and pending requests return to Codex; its done alerts stay on |
| Switch an agent off in **Integrations → AI Agents** | Its approvals stop showing |

**App usage.**
Where your time goes.

| Do this | To |
|---|---|
| Turn it on | Tracking starts — off until you turn it on |
| Pick today, the last seven days, or the last 30 | The app in front then, with its icon, a bar and its time |
| Leave the computer idle for five minutes | Tracking pauses; locking the screen stops it |
| Look back later | Kept on this computer for 30 days |

**Glass.**
The island in clear dark glass instead of black, if you prefer.

| Do this | To |
|---|---|
| Choose Glass in Settings → Appearance → Island | What is behind it shows through, blurred, as you work |
| Move the slider | From clear to dark smoked glass |

**Vitals.**
The machine's own pulse in the island.

| Do this | To |
|---|---|
| Open the page | CPU load and temperature big with the last minute drawn as a sparkline between them, each core a bar, the load averages and the process count, memory / swap / disk bars with their bytes, the network's rates, the battery and the uptime |
| Wait 2 s | Fresh numbers, sampled from /proc, no extension needed |
| Pick a vital in Settings | It rides the closed island beside the wave |
| Set the temperature's unit | Auto, Celsius or Fahrenheit |

**Karaoke.**
The line being sung, in the closed island.

| Do this | To |
|---|---|
| Play a song with synced lyrics | The closed island's centre becomes the line being sung — the cover left, the wave right, the clock waiting |
| Sing along | The width follows the current line within a limited shrink/grow band; an empty current line restores the normal closed island until the next nonempty line |

**Router.**
What your AI gateway reports.

| Do this | To |
|---|---|
| Connect | Requests, tokens in and out, its cost estimate, the top models as bars, and the last ten requests — a health dot once connected |
| Set the period | Last 7 days, or your choice |
| Turn on Show on the notch | Router stats ride the closed island |

**Everyday tools.**
Water, calories and prayer times.

| Do this | To |
|---|---|
| Log water and calories through the day | Today's totals, kept on this computer |
| Open the Prayer page | The day's prayer times on a sun arc, with the next one and how long until it |

**MCP server.**
An optional MCP server for agents outside Notchfolk.

| Do this | To |
|---|---|
| List writes in <code>~/.config/notchfolk/mcp.env</code> | Those writes are allowed; read tools work for your data and actions |
| Give a key no scope | Its restricted tools are not even visible to it |
| Open remote access | Reach it through an authenticated tunnel; on loopback by default |
| Reach beyond the island | One `forge_call` tool forwards to the Forge Anything installed on this machine; system, browser, memory, notes, skills, office, and accounts are Forge's job, not duplicated here |
| Run without Forge | `forge_call` answers with a plain not-installed error; the island tools keep working |

**More AIs.**
More AIs for the assistant.

| Do this | To |
|---|---|
| Pick a provider in Settings | The assistant runs Hermes and Oh My Pi with the providers they are configured for |
| Choose OpenAI-compatible API | Any OpenAI-compatible API answers |

**Camera.**
Live preview in the island, with photo and record buttons and the last
shot as a thumbnail.

**Hello greeting.**
The island says hello as its first shape on every login and relogin, and
again after the lockscreen is unlocked.

**Cupertino lock screen.** Go to **Lock Screen → Lockscreen Mode** and enable
**Show message when locked**, then choose **Set…** to write a note. The note
sits above the account prompt or the music card. The music card centers the
current and next synced lyrics on separate rows. On GNOME releases that expose
fingerprint readiness, the unlock form shows an indicator when that method is
available.

Also: privacy dots while the camera, microphone or screen sharing is in use,
a recording timer with a stop button, and a slim glass top bar that leaves
your windows uncovered.

### Terminal

Select **Terminal** in the island's tab row. Switching to another page hides
the shell; switching back restores it, including any command waiting for input.
Pin the island to keep the terminal visible while you work in another window
or switch workspaces. Unpin it to let the island close when the pointer leaves.

| Do this | To |
|---|---|
| Press **+** | Open another shell in the active tab's directory |
| Press **Expand** | Give an editor or pager more room |
| Press **Open in external terminal** at the right of the terminal header | Continue the same running job in an installed desktop terminal |
| Type `exit` | End the active shell instead of hiding it |

Set **Island → Appearance → Default external terminal** to skip the picker.
If that app is removed, you can pick another. For Wave, choose **Copy command
& open Wave**, paste into a local Wave shell, and press Enter within two
minutes. The original tab stays open until the other terminal attaches.

**Terminal font** in the same group changes the font and size for open and new
shell tabs. To open the page from the keyboard, assign a shortcut under
**Island → Shortcuts**; it starts unset. For shortcuts inside a shell tab,
run `notchfolk-terminal --help`.

## Settings

Click the gear right of the clock in the open island (or Notchfolk's gear in the
**Extensions** app):

- **Island:** Notchfolk's own black island, or Glass, clear dark glass that shows what
  is behind it (windows and wallpaper) blurred, with a slider from clear to dark smoked glass; the top bar on a slider from glass (default) to black, and black anyway while a window reaches it (off by default);
  a little space below the island inside the bar (on by default); auto-hide (always, with a top bar that hides, or beside maximized windows; off by default); a 24- or 12-hour clock (or as GNOME's); privacy dots; which pages the open island has (Music,
  Notifications, Timer, Reminders, Shelf, Calendar, Apps, AI Usage, Vitals) and whether it
  has the AI assistant at all; world clocks, and their cities;
  the closed island inside the bar or hanging below it; with more than one
  display, on the main one or the one you are using; opening when the
  pointer rests on it (and for how long) or only on a click; how long auto-hide waits;
  **Behaviour → Open and close speed**, from 250 to 1000 ms in 50 ms steps (550 ms by default), with growth-linked fades and slides keeping pace.
- **Alerts:** island sounds (soft sounds for island actions, water logs and
  meals - one switch for all of them); apps' notifications in the island (or GNOME's own banners
  instead); over full-screen apps too (off by default); volume and brightness; charging, network, Bluetooth and Caps
  Lock, each on its own; new songs, sounds; lyrics online;
  a reminder before calendar events, and how many minutes before.
  Alerts other than a low battery are not shown while Do Not Disturb is on.
- **Calls:** show calls in the island, and the live preview of the call.
- **Weather:** the city, or following the GNOME World Clock nearest your time
  zone; the temperature's unit — auto, Celsius or Fahrenheit.
- **Clipboard:** turn the history on or off, clear it, what Super+V opens (the
  clipboard history, or GNOME's calendar), and choose apps whose copies are never
  kept (password managers are on the list from the start).
- **Shelf:** how many files the files tray holds — as many as you like; a long
  row scrolls.
- **Timer:** session and break lengths, Do Not Disturb while focusing.
- **Vitals:** the page on or off, which vital rides the closed island beside the
  wave (none by default), and the temperature's unit — auto (the locale's own),
  Celsius or Fahrenheit.
- **Assistant:** the bot's look (shape, colour, glow, with a live
  preview); the assistant on or off, its shortcut, which AI answers and with
  which model (only those your plan includes, with your plan's name), speech recognition, language, and whether it may use the text
  you selected (off by default) or read your notifications; how long a quiet
  conversation is kept, and clearing it now.
- **AI Usage:** on or off, which plans to show (Claude, ChatGPT and Grok on by default; Antigravity, OpenCode and
  Qwen Code off until turned on), the order the plans show in, and when to warn.
- **Integrations:** Router and MCP access, plus **AI Agents** with a switch for each installed Claude Code and Codex
  (on by default; none listed when neither is). **Codex permission cards** is a separate on-by-default choice: off,
  new and pending requests return to Codex while done alerts and other providers stay unchanged.
- **About:** the version and whether it is up to date (with how to update,
  and the switch for asking GitHub once a day), help, a bug report to copy
  (`notchfolkd --report`), and resetting every setting.

### Top Bar, Dock and Control Center

Notchfolk enables its top bar items, dock and Control Center on a new installation.
On GNOME 48 and newer, it also enables the bundled Global Menu. The left side
shows the Logo Menu followed by Desktop and its File, Edit, Go, Window and
System menus when no app is focused. The bundled Global Menu can show shortcut
menus for supported apps, and the standalone Global Menu extension takes
precedence when it is enabled. Reading menus exported by applications requires
the optional upstream Global Menu daemon. On the right, the focused
app icon opens its windows and sits beside Assistant sparkle before the divider.
The dock uses the reference dimensions, magnification, glass and intellihide.
Control Center shows a sliders icon and a 24-hour clock at the right edge.
Wi-Fi, Bluetooth and battery indicators depend on the hardware and system services available.
With this Control Center enabled, it owns the corner clock. Native clock
placement controls are hidden. System indicators and the clock stay after the divider.
**Bar & Dock → Dock → Show dock** controls the dock. Open **Dock settings**
or **Control Center settings** for their options inside Notchfolk Settings.
The **Logo Menu** and **Top Bar Items** groups are on the same page.
The glass panel starts with white text. To use dark text over a bright
wallpaper, enable **Top Bar Colour → Dark text on a light wallpaper**.

If you already have GlideDock version 3 or macOS Control Center version 10,
**Import…** copies your settings and any Control Center icon files to
`$XDG_DATA_HOME/notchfolk/desktop-profiles` (normally
`~/.local/share/notchfolk/desktop-profiles`). Notchfolk runs its bundled Dock
and Control Center with those settings and keeps them separate from the old
extensions' settings.

If a competing desktop extension is active, **Replace old desktop extensions**
appears under **Control Center**. It switches to Notchfolk and restores the
previous enabled extensions if the replacement fails. On Wayland, log out
and back in after installing or updating Notchfolk so the Shell loads the new code.

In Control Center, choose **Edit Controls** to rearrange controls added
from GNOME Quick Settings. Drag the tile to move it, or drag its
bottom-right handle to change its width and height. The panel remembers
both when you reopen it.

### Window Layouts and Wallpaper Schedule

Enable **Bottom-edge layouts** under **Bar & Dock → Window Layouts**.
Drag a window from its title bar to the left or right quarter of the
bottom edge and release it to fill the matching lower quarter.
GNOME still handles the top and side edges. Turn the switch off to use
GNOME's default edge behavior.

In **Control Center Settings → Appearance → Wallpaper Schedule**, choose an
evening image and set the evening and daytime start hours (0–23, local
time). The existing Light and Dark wallpapers return in the daytime.
Setting both hours to the same value leaves the daytime wallpapers in use.
Changing the wallpaper in GNOME Settings keeps that choice and turns the
schedule off. The schedule does not change the color mode.

### Desktop Setup and Activity Profiles

The first install offers **Set up desktop**. Preview the island shape and
material, bundled wallpaper, widgets, and Assistant shortcut. **Skip** keeps
the desktop as installed. Reopen the preview in **Bar & Dock → Desktop setup**
whenever you want. Showing the Assistant shortcut leaves its provider and
sign-in choices in the Assistant settings.

Use **Activity profile** on the same page to switch between Work, Gaming,
Meeting, and Personal. Work shows desktop widgets. Gaming hides the widgets
and the Assistant shortcut and uses Do Not Disturb. Meeting hides widgets,
turns on presentation privacy, and uses Do Not Disturb. Personal releases
those overrides. To save a separate look for Meeting, switch to Meeting and
use **Set up your desktop → Apply choices**. Returning to Personal restores
the previous shape, material, wallpaper, widgets, and Assistant shortcut.
Direct edits outside Desktop Setup and manual Do Not Disturb changes still
carry through profile switches.

### Spotlight Answers and Dock Window Previews

Open Spotlight with **Alt+Space**. Try `2 + 3 * 4`, `1 km to m`,
`time in Asia/Jakarta`, or `09:00 Asia/Jakarta to UTC`. Time conversion
uses today's date at the source. These answers work offline. Select an
answer and press **Enter** to copy it.

In GlideDock, right-click a running app, or focus its icon and press
**Shift+F10**, then open **Window previews**. Choose a window to activate it.
The menu shows up to six live thumbnails and uses an app icon when a window
cannot provide a thumbnail. Preview rows disappear as windows close.
Screen sharing and presentation privacy hide these previews. Your regular
Dock click action still applies to the app icon.

### Desktop Presets

Open **Bar & Dock → Desktop presets** and choose **Export…** to save the
current desktop setup to a JSON file. **Import…** previews the changes and
shows any missing assets or displays before applying the file. **Undo** can
restore the previous setup while Settings remains open.

A preset includes island appearance, bar and Dock settings, Control Center
appearance, bundled wallpapers, and widget placement. Private content and
custom wallpaper files stay on the originating computer. Widgets assigned to
a missing display use available space on the primary display. The widget
editor lists cards waiting for space if the remaining display is full.

### Desktop Widgets

Desktop Widgets starts on with four Small cards at the upper left of the
primary display. Calendar and Weather sit above Clock and Battery & Devices.
One wide Notes card sits below the group.
Open **Desktop Widgets** in Notchfolk Preferences or follow the link from
**Bar & Dock**. Use **Edit Layout…**, press **Super+Shift+W**, or right-click
the wallpaper and choose **Edit Desktop Widgets**. The shortcut is configurable
on the Desktop Widgets page.

Search the gallery or pick a category to see cards in its available sizes.
Drag a preview straight onto the wallpaper, or click to add it to the first
free spot. Drag an existing card or use its arrow keys to move it. Select a
card to remove it or choose another supported size. If the gallery covers a
card, use **Hide Gallery** to reveal that part of the desktop. Drag the gallery title to move
it, or drag the resize button at the bottom right to change its size. You can
also focus the resize button and use the arrow keys. The gallery remembers
its position and size per display. **Done** saves the card layout draft. **Cancel** and **Escape** discard it. Calendar uses the Small size.
Weather, AI Usage and Reminders offer Small, Medium and Large.
Now Playing uses Medium. Battery & Devices, Focus Timer and Water use Small.
Calories and Prayer Times offer Small and Medium. Medium Calories shows the
daily total and goal alongside the three most recent food or drink entries.
**Crystal** uses the blurred wallpaper behind each card. Choose **Color** to
use the cards’ individual palettes or **Monochrome** for a shared palette.

The gallery also offers an analog Clock, Battery & Devices, Notes, Reminders,
Focus Timer, System Vitals, Water, Calories, Prayer Times and Photos. Click Notes to
edit one shared note stored locally in Notchfolk. Battery & Devices uses
reported battery readings, and Reminders shows upcoming reminders and pending
Notchfolk tasks.

Each **Photos** card can show a different picture. Click an empty card to
choose one, or right-click a card to replace its photo. Click a displayed
picture to open it in your default image viewer. Cards from older layouts
use **Desktop Widgets → Content → Photos source for existing layouts** until you pick a photo
for the card. A folder set there rotates through its top-level photos every
ten minutes.

Click a widget with a matching page to open its details in the island.
Calendar opens to today. Click a track’s cover or title to open Music.
The playback buttons control playback from the desktop. In the editor, clicks
select a widget for placement and sizing.

Widgets sit behind application windows and hide in Overview and on the lock
screen. Disabling the feature keeps your saved layout. In Desktop Widgets
preferences, **Restore Default Layout** brings back the five starter cards and
**Clear Layout** removes all cards. Both ask for confirmation and keep the
shared note and photo files. Now Playing and AI Usage
use the same local Notchfolk daemon data as the island. AI Usage shows the
reported percentage used. Calendar shows events saved in Notchfolk. Weather
uses the same location and units as the Weather page. Set these in Notchfolk
Preferences before adding the widget.

### NotchFolk Backup

Use **Bar & Dock → NotchFolk Backup** to export your Desktop Note, tasks,
reminders, local calendar, water or calorie log, or favorite apps. Choose one
category per file. Restore previews the category and replaces its current
data only after you confirm. A favorite apps backup records desktop app IDs.
Install those apps separately on the destination computer.

Backup files contain readable JSON. Store them somewhere private. Sign-ins,
chat, clipboard history, photo files, and external calendars are outside
this backup. Calendar entries waiting to sync to another account are
restored as local events.

### Lock Screen and GDM

Notchfolk Lockscreen and Clean lock screen top bar are enabled by default.
Their switches are under **Bar & Dock → Top Bar**. The **Lock Screen** page
configures the clock, wallpaper, prompt, and animations. The Cupertino layout
shows the account avatar and name before the password prompt. Saved layout and
profile visibility choices are kept on upgrade.

When music is playing or paused, Cupertino shows its cover, progress, and
playback controls. Available synced lyrics appear on the card. The account
profile returns when playback stops.

The GDM login-screen theme is an experimental, separate opt-in for GNOME
Shell 51 on supported systemd-managed GDM setups. From the source checkout or
release archive, use `./install.sh --with-gdm`. The GDM step asks for sudo.
The overlay applies the next time the greeter starts. The
[GDM instructions](../experiments/mactahoe-gdm/README.md) cover requirements,
installation, removal, and TTY recovery. Full login and recovery testing on a
VM with an actual GDM seat is still pending.

## Troubleshooting

**The island does not appear after installing.** Log out and back in (on
Wayland this is required once). Then check that it is enabled:
`gnome-extensions info io.galyarderlabs.notchfolk`.

**Music or lyrics do not show.** Check that the background service runs:
`systemctl --user status notchfolkd`, and read its log with
`journalctl --user -u notchfolkd -f`. Songs LRCLIB does not know show "No lyrics
found"; a busy service retries on its own.

**Files cannot be dragged in or out.** The release package includes the
drag-and-drop helper; when building from source, install `libgtk-4-dev`
(Fedora: `gtk4-devel`) and run `./install.sh` again.

**A phone can't open the Shelf.** It must be on the same Wi-Fi as the computer
(not a guest network that keeps devices apart). A firewall that blocks
incoming connections keeps it out too: with ufw, the island offers the
command (**Copy fix**), `sudo ufw allow from <your network> to any port 47830:47839 proto tcp`;
with firewalld on a zone that blocks them (Fedora Workstation's own does not),
`sudo firewall-cmd --permanent --add-port=47830-47839/tcp && sudo firewall-cmd --reload`.
Notchfolk never changes the firewall itself, and listens only while you share.

**Another extension covers the island.** Extensions that restyle or move the
top bar (Dash to Panel, Hide Top Bar, other islands) can get in the way;
turn them off in the Extensions app.

**The voice assistant does not answer.** Run `~/.local/bin/notchfolkd --doctor`: it says what
is missing (speech recognition, an AI, or its sign-in) and what to run.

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

**Something else.** Run `~/.local/bin/notchfolkd --report` (or Settings → About → Copy a bug
report): it gathers the versions, what works and recent logs, without your
data. Please [open an issue](../../issues) and paste it there.

With a .deb, .rpm or AUR package, Notchfolk's commands are in `/usr/bin`: run
them by name alone (`notchfolkd --doctor`, `notchfolkd --report`).

## Uninstalling

```sh
~/.local/bin/notchfolk-uninstall
```

(or `./uninstall.sh` from the release package or the source folder). This
removes the extension, the programs, the service, the font, the voice
assistant's speech recognition and Notchfolk's caches, and lifts a battery charge
limit Notchfolk set; it also takes Notchfolk's hooks out of Claude Code's and Codex's
settings. Your tasks, calendar events, clipboard history, shelf and
timer settings stay in `~/.local/share/notchfolk` until you delete them.

Remove Notchfolk this way, not with the Extensions app's Remove button, which
deletes only the extension and leaves `notchfolkd` and its hooks behind. For a
system-wide package, each user runs `notchfolkd --unhook-all` first (and
`notchfolk-charge-limit 100` if the assistant set a battery charge limit), then
remove it with `sudo apt remove notchfolk`, `sudo dnf remove notchfolk` or
`sudo pacman -R notchfolk-bin`.
