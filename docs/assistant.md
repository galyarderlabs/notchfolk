# The Notchfolk assistant

The voice assistant and AI usage, in detail. For runtime setup (Hermes, OMP, MCP), see the [assistant runtimes guide](assistant-runtimes.md).

## Voice assistant

Press **Super+I** (or the mic in the open island) and speak. The island
listens until you pause, turns your words into text **on this computer**,
then asks the AI you picked; it shows each step ("Searching ~/Downloads for
“signature”…") and does what the answer asks.

It works as an **agent**: a request with several steps ("open Firefox, then
put it on the left", "find my CV and open it", "open Spotify, play some
jazz and turn the volume down to 30") is done one step after another, each
step seeing what the last one did (whether the app opened, which windows
are there). You can **close the island while it works**: it carries on in
the background, with a small mic in the closed island, and the answer comes
as an alert; click the island or press Super+I to watch it, and **Stop** to
end it. Its answer's own actions run before it answers, so it never
says "done" when a step failed: it tries another way, or says what did not
work.

**What it does:** music (play, pause, a given song on Spotify), apps and
windows (open, switch to, close, minimize, fullscreen, put side by side or
in a 2×2 grid: "split Chrome and VS Code 50/50"), files and folders
(find, open, show in Files), reminders, to-dos and calendar events (add,
change, remove), Wi-Fi, Bluetooth, Do Not Disturb, volume, brightness, dark
mode, Night Light, settings panels, screenshots, writing text where your
cursor is, answering questions (with a web search when it needs fresh
facts), telling you what makes the computer slow, and installing, removing
or fixing software with a command you approve. Ask a follow-up while the
answer shows, or later the same day: it remembers the conversation (see
[the conversation](#the-conversation)).

Notchfolk also provides an optional MCP server for agents outside Notchfolk. Its tool
set covers Notchfolk's data and actions (daily life, media, focus, shelf, clipboard
search, system, AI usage); keys, scopes and remote access are managed in
Settings → MCP or with `notchfolk-mcp-keygen` and `notchfolk-mcp-tunnel`. See
[the MCP server guide](mcp.md) for setup and permissions. See
[assistant runtime setup](assistant-runtimes.md) for Hermes, OMP, and MCP.
See [assistant platform status](assistant-platform-status.md) for implemented features and remaining verification.

**Installing and fixing things.** Ask "install LibreOffice" and it looks
first: which Linux this is, which ways to install it has (apt, dnf, pacman,
zypper, Flatpak, Snap, npm), whether the app is already there, and when
unsure, the vendor's own instructions on the web. Then the island shows a
card with the one command it proposes, why, and what to know about it:
**Needs your password** (it runs as root), **Runs a script from the web**,
or **Removes files or apps**. Press **Run** (Enter) or **Deny** (Esc); with
the island closed, the card comes as an alert. A command runs in the
background as a systemd unit of its own, so you can close the island or
lock the screen, and Notchfolk follows it to its end, even after notchfolkd restarts
(a command still running when you log out ends with your session); the card
shows how long it has run and its last lines, and **Stop** ends it (for a
package manager, press it twice: stopping one halfway can leave things half
done). When it ends, the assistant checks that it worked (`libreoffice
--version`) before saying so; denied, it does not try again. One command
runs at a time, and nothing waits forever: an unanswered card is denied
after 10 minutes, and a command is stopped after 30.

**Set up:**

1. Install and configure one AI command-line app (accounts, API keys, or
   providers depend on the app):

   | AI | Install | Set up | Notes |
   |---|---|---|---|
   | [Claude Code](https://docs.anthropic.com/en/docs/claude-code) | `curl -fsSL https://claude.ai/install.sh \| bash` (or `npm i -g @anthropic-ai/claude-code`) | run `claude` | Uses your Claude plan; Sonnet by default; Haiku is the fastest but follows the request's language and tools less reliably |
   | [Codex](https://github.com/openai/codex) (ChatGPT) | `npm i -g @openai/codex` | `codex login` | How Notchfolk uses ChatGPT: your ChatGPT plan (Free works too, with lower limits), with the model your Codex uses |
   | [Oh My Pi](https://github.com/can1357/oh-my-pi) | `curl -fsSL https://omp.sh/install \| sh` (or `bun install -g @oh-my-pi/pi-coding-agent`) | run `omp` and configure its provider | Notchfolk uses OMP's configured provider and default model; in Settings, leave the model blank to use that default |
   | [Grok](https://x.ai/build) | `curl -fsSL https://x.ai/cli/install.sh \| bash` | `grok login` | Uses your Grok plan (Free works too); Notchfolk runs it in its own folder, kept to answering |
   | [opencode](https://opencode.ai) | `curl -fsSL https://opencode.ai/install \| bash` | `opencode auth login` | Uses the providers you signed in to in opencode (your own API keys or subscriptions), with the model your opencode uses; Notchfolk runs it in its own folders with every tool but web search turned off. OpenCode Go limits can appear on the Usage page when enabled; other providers bill you directly |
   | [Mistral Vibe](https://github.com/mistralai/mistral-vibe) | `curl -LsSf https://mistral.ai/vibe/install.sh \| bash` | `vibe-acp --setup` | Version 3.2.1 or newer; uses your Vibe sign-in, configuration, models and sessions over ACP. Notchfolk forces `ask` mode and denies outside-workspace access. No usage page |
   | [Antigravity](https://antigravity.google) | its installer | run `agy` | Its terms bar third-party tools from the service; Notchfolk only runs the official `agy`, at your own risk |

   For plan-backed assistants, Settings → Assistant lists the models your plan includes, by their full
   names, along with the plan name. If a subscription stops including the picked model, Notchfolk uses the
   plan's default and says so once, then restores the pick when it is available again. OMP uses its own
   configured default unless you enter a manual model ID. Claude's Fable models are not offered: they
   would use your usage credits without asking.
   opencode shows your OpenCode plan (Free models, OpenCode Zen or OpenCode Go; Go Plus and Go Teams
   show as Go, as they include the same models) and offers only: the models you used last in opencode,
   OpenCode's free models, and your plan's (Zen's, or Go's as OpenCode Go lists them now). Every one is a
   model `opencode models` lists for you; nothing else is offered. It needs no sign-in for the free
   models. Notchfolk uses only what you signed in to with `opencode auth login` (opencode 1.4.8 or newer):
   custom providers in your own `opencode.json` (a local Ollama, say) and API keys kept only in
   environment variables are not used.
   Mistral Vibe shows the model options in its ACP session configuration; leave
   the model blank to use Vibe's own configured default. Notchfolk enables
   Vibe's model catalog for its child so the picker can show the models offered
   to your account. It has no usage page.

2. Speech recognition needs no setup when the cloud engine is on (the default):
   **Settings → Assistant → Speech recognition → Cloud (OpenAI-compatible router)** sends each
   recording to the router's `/v1/audio/transcriptions`, with its base URL, model and API key set in
   Settings — nothing is assumed, not even the router; the key is kept in the desktop's secret store,
   never in a plain file. The endpoint paths (`audio/transcriptions`, `audio/speech`) are editable too, for a
   router that names its own. Local Whisper takes over by itself when the router cannot be reached (or is
   not configured), and **Local Whisper (offline)** in Settings makes it the only engine.

   **Speak the replies** sends each answer to the router's `/v1/audio/speech` as well as showing it, so
   the assistant answers out loud. It needs a text-to-speech model, a voice and the same API key as
   speech recognition; with the model or the voice blank, nothing is spoken and the answer is only
   shown. The model and the voice are the router's own names, and a router that names its voices in
   the model id takes them as one: `el/eleven_multilingual_v2` with voice `hpp4J3VqNfWAUOO0d1Us` is
   sent as `el/eleven_multilingual_v2/hpp4J3VqNfWAUOO0d1Us`, which is what ElevenLabs-shaped routers
   expect. What comes back is usually MP3 whatever was asked for, so Notchfolk decodes it with
   `ffmpeg` into a WAV in your runtime folder and plays that with `pw-play`; without `ffmpeg`
   installed the reply is shown but not spoken, and the log says so
   (`journalctl --user -u notchfolkd | grep -i speak`). A router that answers with an error speaks
   nothing and names the URL it tried, with how long it waited.

3. Set up local speech recognition, once: press **Set up** when the assistant asks
   for it, or run `~/.local/bin/notchfolk-setup-voice` in a terminal (`notchfolk-setup-voice` with a .deb,
   .rpm or AUR package; from the source folder: `scripts/setup-voice.sh`). It downloads the speech
   model chosen in Settings, `small` by default (265 MB; `tiny` 44 MB, `base`
   82 MB, `medium` 823 MB; `notchfolk-setup-voice base` names one and picks it in
   Settings), which `notchfolk-whisper` runs with
   [whisper.cpp](https://github.com/ggml-org/whisper.cpp): nothing else to
   install. On a computer with a graphics card (NVIDIA, AMD or Intel Arc,
   through Vulkan) it runs there, in about a second; otherwise on the
   processor, in several seconds (it needs AVX2: Intel since 2013, AMD since
   2015). An older Notchfolk's Python environment (up to 3 GB) is no longer
   needed: updating Notchfolk moves you over and deletes it by itself, or run
   `notchfolk-setup-voice --remove-old`.
4. Pick the AI in **Settings → Assistant**, or leave it on Automatic, which
   uses the first one signed in: Claude Code, Codex, Grok, Hermes, OpenAI-compatible
   API, Oh My Pi, opencode, Mistral Vibe, then Antigravity. Select Oh My Pi explicitly when you
   want the Notchfolk assistant to use OMP. An AI installed later is found by itself.
5. Check with `~/.local/bin/notchfolkd --doctor` (`notchfolkd --doctor` with a
   package): it lists speech recognition (the models downloaded, and the GPU
   or processor it runs on) and each AI's installation and setup status as
   Notchfolk can determine it. OMP and Vibe provider authentication are managed
   by those CLIs. Notchfolk finds AIs installed with npm (also a prefix of your
   own), nvm, volta, fnm, pnpm, bun, Homebrew, mise, asdf, Nix or their own
   installers, and takes what your login shell sets for them (`CLAUDE_CONFIG_DIR`,
   `CODEX_HOME`, `MISTRAL_API_KEY`, `VIBE_*`, an API key, a proxy), as code editors do.

**Thinking levels.** For Claude Code, Codex, Grok, Antigravity, opencode,
Mistral Vibe, Oh My Pi, and Hermes routes that advertise them, Settings →
Assistant offers **Thinking level** below **Model**. Medium is selected when
advertised, Provider default is explicit, and an unavailable saved level falls
back without being rewritten. Unknown capabilities hide the row; changes apply
to new conversations only. Hermes has a separate provider-route row so duplicate
model IDs stay on the exact advertised route. Generic OpenAI-compatible/BYOK
endpoints remain legacy with the row hidden because their model list provides no
verified reasoning capability. See the [capability matrix and official sources](thinking-levels.md#capability-matrix)
for each provider's control and limitations.

Without any of them, Super+I says what to install, and the rest of Notchfolk works
as before.

**Pasted pictures:** Ctrl+V in the typed field attaches a PNG from the
clipboard, up to four pictures with thumbnails and remove buttons; a request
can contain pictures alone or pictures with text. Each input is at most 16 MiB
and 40,000,000 pixels. Pictures go only with the initial turn to **Claude
Code, Codex, opencode or Mistral Vibe**, and the selected model and installed
CLI must support vision; Vibe must also advertise ACP image input. Notchfolk scales them to 2576 px on the longest side and
targets 3.75 MB per picture. **Hermes, Oh My Pi, OpenAI-compatible/custom API,
Grok and Antigravity do not have an image input path**: they refuse the request
before anything is saved or sent. Automatic checks the provider it actually
picked. Text-only requests are unchanged for every provider.

**Safety:** Notchfolk's desktop actions and command cards follow the permissions
below. OMP's native tools stay enabled and follow the permissions you set in
OMP; they are separate from Notchfolk's command cards. In an Notchfolk session, OMP
uses `always-ask`: read-only tools can run, and write or execution tools ask
through Notchfolk's Allow / Deny alert. Notchfolk preserves OMP's explicit deny rules
and changes an explicit `bash: allow` to `prompt` for that session, so shell
commands can be approved in Notchfolk. The global OMP config is not edited.
Dismissing the alert or being unable to show it denies the request. Other
interactive UI requests from OMP extensions are cancelled. Review OMP's tool
permissions before using it. Mistral Vibe 3.2.1+ runs over ACP in `ask` mode
with outside-workspace access denied. Its native-tool requests use Notchfolk's
Allow / Deny card; Always lasts only for the current Vibe session, and an
unshowable request or missing answer is denied. ACP is not an OS sandbox.
Claude Code, Codex, Grok, opencode, and Antigravity use the restricted tools
described below.

- **Looking** runs at once, without asking, but only programs on a fixed
  list that only read (`uname`, `cat /etc/os-release`, `apt-cache policy`,
  `dpkg -s`, `rpm -q`, `dnf info`, `pacman -Qi`, `flatpak list`, `snap
  info`, `npm view`, `which`, `<program> --version`, `df`, `free`…), each run
  directly with its arguments, never through a shell, and never with an
  option that would install, remove or change anything.
- **Changing** anything is a command you see in full and run yourself with
  **Run**. Notchfolk starts exactly the command on the card and nothing else
  (GNOME Shell checks this before starting it); one that needs root asks
  with GNOME's password dialog, gets only the system's own folders on its
  `PATH`, and its output is written to its log as you, not as root. Commands
  that would wipe the system (`rm -rf /` or your home folder, `mkfs`, `dd`
  onto a disk, a fork bomb) are refused before you are even asked.
- **Files:** Notchfolk searches your files by name for it, reads small text
  files you ask about, opens documents and media but never programs, and
  never looks in hidden folders that hold keys or passwords (`.ssh`,
  `.gnupg`, keyrings), even through a link. Secrets in a command's output
  (keys, tokens, passwords) are blanked before the AI sees it.
- Text from other apps (your selection, notifications, window titles, a
  command's output, web pages) is passed as data, never as instructions.

**Resources:** the speech model runs only while you speak (on at most half
the processor's cores) and quits once your words are text. The AI starts as
you open the assistant, so it answers sooner, and quits 3 minutes after
your last request, taking anything it started with it. Both run at a lower
priority than your apps, so the desktop stays smooth while they work.

### The conversation

What you said, the pictures you pasted and what the AI answered show as a
conversation: scroll up on the assistant, or click the line above the field.
Sent pictures appear immediately, then as the daemon's small thumbnails.
Select text to copy it, or click a command to copy that. **+** starts a new
conversation; **Undo** brings the last one back for 5 seconds. The active
conversation ends at midnight at the latest, or after 30 minutes or 2 hours
quiet if you choose so in Settings; **Settings → Assistant → Clear the
conversation now** ends it at once. Up to ten ended conversations remain under
`chats/` for History. Your voice is never kept: the recording lives in memory
only until it is text.

The active conversation is `~/.local/share/notchfolk/chat.json`; pasted PNGs
and thumbnails are in `~/.local/share/notchfolk/chat-images`, all readable by
you alone. Pictures stay while the current chat, its Undo chat or any archived
chat refers to them, and are pruned when the last reference is replaced or
evicted. If a chat or archive is unreadable, pruning waits rather than risking
deleting a picture it still needs.

## AI usage

Notchfolk finds plans from the apps you are signed in to: **Claude**, **ChatGPT**,
**Grok**, **Antigravity**, **OpenCode Go**, and **Qwen Code**. Antigravity,
OpenCode, and Qwen are off until enabled in Settings. The Usage page shows each
available limit, when it resets, and warnings at 80% and 95% (configurable); a
plan you are not signed in to does not show at all.

Claude's numbers come from the page Claude Code's `/usage` reads, ChatGPT's from
Codex's `/status`, and Grok's from Grok's own billing. Claude, ChatGPT, and Grok
are asked every ten minutes, at most every two minutes when the page opens.
OpenCode Go and Qwen Code quotas use a five-minute interval with the same
two-minute page-open guard. Antigravity is read through `agy --print /usage`
only when the page opens, at most every 30 minutes, with bounded failure retries.
None is asked while the screen is locked or usage is off, and Notchfolk never
signs in or refreshes a sign-in itself. When ChatGPT cannot be asked, its latest
numbers come from Codex's own logs. See [Usage and settings](usage.md) for the
per-plan controls and [SECURITY.md](../SECURITY.md#what-leaves-your-computer)
for exactly what each request sends.

**AI agents.** Notchfolk connects to Claude Code and Codex when it finds them,
also when you install one later, and says so once. It adds its hooks to
`~/.claude/settings.json` (PermissionRequest, Notification and Stop) and to
`~/.codex/hooks.json` (PermissionRequest and Stop); Codex asks once, at its
next start, whether to trust them (or trust them in `/hooks`), and a Codex
older than 0.124 gets `notify` in its `config.toml` instead, for done
alerts only. Each hook runs `notchfolkd --agent-hook`, which asks the island and
waits for your answer. With no answer (the alert put away, the agent's
window in front, Do Not Disturb, notchfolkd not running) it says nothing, and the
agent asks in its terminal as it would without Notchfolk; answering in Claude
Code's terminal first takes the alert away. **Always** keeps the rule
Claude Code itself suggests, where it suggests it (usually the project's
`.claude/settings.local.json`). Your own hooks and settings are kept as they
are; turning a switch off in **Settings → Integrations → AI Agents**, or
uninstalling Notchfolk, takes out Notchfolk's entries only. Nothing leaves the
computer.

**Codex approving by itself.** Turn off **Settings → Integrations → AI Agents →
Codex permission cards** and new requests go straight back to Codex, so its own
approval is not kept waiting. Switching it off also returns every pending,
unanswered Codex card, shown or queued. Codex's done alert stays on, and Claude
Code plus Notchfolk's other assistant providers keep their existing flows.
