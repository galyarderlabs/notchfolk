# Security policy

## Supported versions

Security fixes go into the latest release. Please update to it before
reporting.

| Version | Supported |
|---|---|
| 1.4.x | Yes |
| 1.3.x and older | No |

## Reporting a vulnerability

Please do not report security problems in public issues.

Report them privately instead, through **Security → Report a vulnerability**
on this repository, or by contacting the maintainer, Galyarder Labs, at
contact@galyarderlabs.com.

Include what you found, how to reproduce it, and what an attacker could do
with it. You will get a reply within 7 days. Once a fix is released, you are
credited in the changelog unless you would rather not be.

## Verifying a release

Each release's tarball, `.deb` and `.rpm` are built by GitHub Actions from
the tagged source and carry a build provenance attestation. With the
[GitHub CLI](https://cli.github.com):

```sh
gh attestation verify notchfolk-<version>-x86_64-linux.tar.gz --repo galyarderlabs/notchfolk
```

`get.sh` also checks each download against the release's `.sha256`, and the
AUR package `notchfolk-bin` checks the same tarball against the SHA-256 in its
`PKGBUILD`.

## What leaves your computer

Notchfolk runs as your user, with no server of its own and no telemetry. It
connects to the network only for these:

| What | Where to | What is sent |
|---|---|---|
| Synced lyrics | [LRCLIB](https://lrclib.net) (`lrclib.net/api`) | The playing song's title, artist, album and length, once per song (then cached) |
| Synced lyrics, NetEase fallback | [NetEase Cloud Music](https://music.163.com) (`music.163.com/api`) | The playing song's title and artist, only when Settings → Alerts → "Lyrics from NetEase too" is on and LRCLIB has none for the song; cached apart from LRCLIB's (`~/.cache/notchfolk/lyrics-netease`), and a failed lookup leaves LRCLIB's answer standing. Off by default, and greyed out while lyrics are off |
| Cover art | The address the music player gives for the song's cover | A plain download of that picture, then cached; failed downloads are retried with exponential backoff (5, 10, 20… seconds up to 300 seconds) only while that song is current |
| Claude plan usage | `api.anthropic.com/api/oauth/usage` | Claude Code's own sign-in token, read from Claude Code's credentials; Notchfolk never signs in or refreshes it. Off when AI usage, or Claude in it, is turned off |
| ChatGPT plan usage | `chatgpt.com/backend-api/wham/usage` | Codex's own sign-in token and account id, read from Codex's `auth.json`; Notchfolk never signs in or refreshes it. Off when AI usage, or ChatGPT in it, is turned off |
| Grok plan usage | Grok's own billing (`cli-chat-proxy.grok.com/v1`, or the address set in Grok's own config; https only) | Grok's own sign-in token and user id, read from Grok's sign-in; Notchfolk never signs in or refreshes it. Only x.ai/grok.com sign-ins are read — a third-party session in Grok's `auth.json` is left out. Off when AI usage, or Grok in it, is turned off |
| Antigravity plan usage | Through the local `agy` CLI (`agy --print /usage`), which reaches Google's servers under your own Antigravity sign-in | A read-only usage request when the Usage page opens, at most every 30 minutes; the keyring item's existence is asked, its secret never read. Off when AI usage, or Antigravity in it, is turned off |
| OpenCode Go quota | `opencode.ai/inference/go/v1/usage` with your OpenCode Go key, or opencode 2's own Console API through the local `opencode` CLI | A read-only quota request, with the key read from your own opencode sign-in (`auth.json` on 1.x, `opencode auth export` on 2.x); Notchfolk never signs in or refreshes it. Off when AI usage, or OpenCode in it, is turned off |
| Qwen Code quota | Through the local Bailian CLI (`bl usage …`), which reaches Alibaba Cloud's plan endpoints (`*.maas.aliyuncs.com`, `*.dashscope.aliyuncs.com`) under your own Console sign-in | A read-only quota request for your Token or Coding Plan, found from Qwen Code's own configuration. Off when AI usage, or Qwen Code in it, is turned off |
| Voice assistant | The AI provider you picked (Claude Code, Codex, Grok, Hermes, OpenAI-compatible API, Oh My Pi, opencode, Mistral Vibe or Antigravity), through its own CLI or API under your plan or key | The text of your request (speech is turned into text on this computer), the context it needs (time, open apps and windows, reminders and events, which Linux and package managers this is), the output of the checks and commands it runs for you (with keys, tokens and passwords blanked), the conversation so far and, only if you allow it, the selected text or your notifications; for a pasted-image request, the scaled PNG images go only to Claude Code, Codex, opencode or Mistral Vibe (the gate is the provider, not the model; Vibe must also advertise ACP image input). Hermes, OMP, OpenAI-compatible/custom API, Grok and Antigravity refuse them before anything is saved or sent |
| Hermes's model and capability list | The Hermes gateway's own address (`/api/model/options?include_unconfigured=false`; legacy `ListModels` uses `/v1/models`) | A read-only request with the gateway's own bearer token when Settings or the assistant refreshes its catalog; model/provider names and advertised thinking capabilities only, never request content |
| Web search by the assistant | Whatever the AI's own web search and page reading reach; opencode searches with [Exa](https://exa.ai) (`mcp.exa.ai`), as opencode does for its own models, and reads no pages itself | Search words and page addresses the AI chooses for your request |
| Package checks by the assistant | Your package managers' own servers (npm's registry, Snap and Flatpak stores, dnf's mirrors) | Package names it looks up, when a check like `npm view codex` or `snap find vlc` asks them |
| Song check | `open.spotify.com/oembed` | A Spotify link the AI suggested, to check it exists before playing it |
| OpenCode Go's models | `opencode.ai/zen/go/v1/models` (OpenCode's public model list) | A plain request, no key, only with an OpenCode Go sign-in, when Settings or the assistant looks at opencode's models (at most every 6 hours) |
| OpenCode's model list | Through the local `opencode` CLI in Notchfolk's sandbox (`opencode models` on 1.x, 2.x's own API `opencode api GET /api/model`), which may reach provider servers under the sign-ins shared into the sandbox; the 1.x catalog (models.dev's) is fetched again when a day old | Model names and prices only, never request content |
| Mistral Vibe's model list | Through the local `vibe-acp` 3.2.1+ ACP session options, which may reach the providers in your own Vibe configuration under your sign-in | Model names and configuration only, never request content; when Settings asks (at most once a minute) and as the assistant opens (at most every 6 hours). The child enables Vibe's current model catalog (`VIBE_ENABLE_MODEL_CATALOG=true`); telemetry, OpenTelemetry and Vibe update checks are off for this child process |
| New versions | `api.github.com` (Notchfolk's latest release) | A plain request, at most once a day; off when New versions is turned off in Settings |
| Speech model | `huggingface.co` (the official whisper.cpp and Silero files) | A plain download, only when you run `notchfolk-setup-voice` (or press Set up); each file's SHA-256 is checked |
| Shelf files you share with your phone | Your phone, over the local network, only while sharing (see below) | The names, sizes and contents of the Shelf's files, to a phone you allowed; nothing goes through the internet |
| Events you add to an account's calendar | That account's server (Google, or another in Online Accounts), through Evolution Data Server, as any calendar app sends it | The event's title, day and time, once, when you add it to that calendar (picked with the chip in the add field). Just before, notchfolkd opens a connection to that server and closes it, sending nothing, to see it is in reach; behind a proxy it skips that |
| Composio (mail and drive) | The Composio CLI on this machine (`~/.local/bin/composio`) - the only process that leaves it, reaching the user's Google mail and drive accounts as the toolkits the user linked | Nothing of Notchfolk's: the OAuth grants are Composio's own (`composio login` once, `composio link` per account), never a token in the keyring; Notchfolk's tools invoke the CLI as a subprocess and read its JSON - the hosted MCP endpoint is not used. Off when the CLI is not installed (the domain is not offered) |
| The MCP server (the world domains) | On this machine, on loopback by default | The System domain's subprocess tools run commands on this machine behind `system:write`; the Browser domain talks to the Camoufox server on localhost or the user's own Chromium over its debug port (an open port reachable by any local process); the Memory domain talks to the Hindsight engine's own endpoint; the Notes domain reads the user's own Obsidian vault; the Skills domain reads the skill trees on the machine; the Office domain spawns the OfficeCLI binary; the Composio domain invokes the Composio CLI (the only process that leaves the machine, reaching the user's mail and drive accounts under Composio's own OAuth). Each domain is offered only when its own backend is on the machine; a restricted tool is not visible to a key without its scope |
| Weather | GWeather's own sources (met.no, and the airports' METAR reports), through GNOME's own library | A plain request for the location picked in Settings (or the nearest GNOME World Clock), every 30 minutes while the Weather page is open |
| Earthquakes | BMKG's public feed (`data.bmkg.go.id`) and USGS's public query (`earthquake.usgs.gov`), for the city selected in Weather | Plain requests, no key, while the Weather page is open; BMKG supplies Indonesia, USGS other locations and gaps - nothing is sent but the requests themselves |
| LLM Router usage | The gateway's own address (Settings → LLM Router: the local default, or the base URL you set) | Read-only requests for the usage numbers, with the token the gateway's own CLI uses on this machine (never a password); the numbers never go anywhere else. Off when LLM Router is turned off; while its chip and page are not shown, nothing is asked at all |

When ChatGPT can't be asked (offline, signed out), its limits are read from
Codex's own logs on this computer, with no network at all.

The Notchfolk website demo runs entirely in the browser with memory-only fixtures. GitHub Pages serves same-origin static HTML, JavaScript, CSS, fonts, icons, and cover images; the demo sends no fixture state, credentials, notifications, calendar events, or provider requests and opens no D-Bus or phone connection. External repository, release, issue, and coffee links are followed only when the visitor chooses them. The install-command Copy button uses the browser Clipboard API only after that explicit gesture.

## What stays on your computer

- The clipboard history, shelf, reminders, calendar events kept in Notchfolk (with
  Notchfolk picked, with no account, or waiting for their calendar's server to be
  in reach), timer settings and the assistant's conversations, in `~/.local/share/notchfolk`
  (readable by you only). The active conversation ends at midnight at the latest
  (or after 30 minutes or 2 hours quiet, as set in Settings), on **+**, and on
  **Clear the conversation now**; up to ten ended conversations remain under
  `chats/` for History. opencode keeps Notchfolk's copy in
  `~/.local/share/notchfolk/opencode`, apart from your own opencode's, and its
  models list in `~/.cache/notchfolk/opencode`. With opencode 2.x, the sign-ins
  shared into that copy live in its own database
  (`~/.local/share/notchfolk/opencode/data/opencode/opencode.db`), and
  `shared.json` in Notchfolk's opencode folder
  (`~/.local/share/notchfolk/opencode/shared.json`) records only the ids of the
  sign-ins copied from yours — which provider integrations are signed in, no
  keys or tokens — in a folder mode 0700 and a file mode 0600.
- Mistral Vibe's sign-in and configuration stay in Vibe's own storage; Notchfolk does not copy them. Its ACP sessions use Notchfolk's private assistant workspace. A session the same connection just created there can be deleted before Vibe lists it; every other delete and every prune requires a session-list entry whose canonical `cwd` is that workspace, so Vibe sessions elsewhere are left alone.
- Pasted chat pictures, as sent (scaled to 2576 px on the longest side and
  targeting 3.75 MB), and their thumbnails (192×144 px at most), live in
  `~/.local/share/notchfolk/chat-images` (folder mode 0700, files 0600), named
  by content hash. They are retained while the current chat, its Undo chat or
  any readable archived chat refers to them, and pruned after the last reference
  is replaced or evicted and after failed or cancelled requests. An unreadable
  current chat or archive suspends pruning rather than risking deletion of a
  picture whose reference cannot be read. Paste input is limited to four PNGs,
  16 MiB and 40,000,000 pixels each; `AskWithImages` is GNOME-Shell-only and
  decoding/scaling runs off the runtime thread.
- Logs of the commands the assistant ran for you, in
  `~/.cache/notchfolk/runs` (readable by you only), deleted once Notchfolk has
  followed each to its end.
- Caches of covers and lyrics, in `~/.cache/notchfolk`.
- Optional cava-driven seekbar waves and closed-island bars are local only: cava reads the computer's audio through PipeWire or PulseAudio and writes levels to Notchfolk's private runtime config/stdout. It runs only while the relevant visualization is visible and enabled, and sends nothing anywhere.
- Blur My Shell integration and wallpaper-driven top-bar text are local only: Notchfolk reads the other extension's settings and native wallpaper files on this computer. These integrations send nothing anywhere.
- Overview blur reuses GNOME's shared `BackgroundSource` ([GNOME 46](https://gitlab.gnome.org/GNOME/gnome-shell/-/blob/46.0/js/ui/background.js), [current](https://gitlab.gnome.org/GNOME/gnome-shell/-/blob/main/js/ui/background.js)), not a separate wallpaper loader. It adds no wallpaper endpoint or request flow and sends nothing anywhere.
- What your login shell sets for your AI tools: once at start, notchfolkd runs
  your shell as a login shell to read its environment, and keeps only
  `PATH` and the variables those tools read (`CLAUDE_CONFIG_DIR`,
  `CODEX_HOME`, `MISTRAL_API_KEY`, `VIBE_*`, `ANTHROPIC_*`, `CLAUDE_CODE_*`,
  `OPENAI_*`, `AWS_*`, proxy and certificate settings, where Node managers live). They stay in
  notchfolkd's memory and go only to the AI tools it starts.
- Your voice: speech is recognised by whisper.cpp (notchfolk-whisper) on this computer, and
  the recording is never stored or sent.
- The call preview: GNOME Shell draws it from the call's window as it is on
  screen; nothing is recorded, and it hides while you share your screen.
- Meeting links: read from the event in your desktop calendars (Evolution
  Data Server) on this computer, and opened in your browser only when you
  click Join.
- AI agents: for each of Claude Code and Codex it finds (unless turned off
  in Settings), Notchfolk adds its hooks to `~/.claude/settings.json` or
  `~/.codex/hooks.json`, keeping a copy of the file as it was
  (`*.notchfolk-backup`) the first time. The hook runs `notchfolkd --agent-hook`,
  which passes what the agent asks (the project's folder name, the tool and
  its command or file) or its last message to the island over the session
  bus, and for a permission waits for your answer and prints it for the
  agent; nothing is sent anywhere. Only GNOME Shell can answer it. With Codex
  permission cards off, new and pending requests are returned to Codex locally
  instead of waiting for a card; its done alerts are independent. A
  command the island cannot show whole (over more lines, longer than 160
  characters, or with hidden characters) is never asked there: the agent
  asks in its terminal. **Always** keeps only the rule the agent suggests
  for that command or folder, never a change of its permission mode. Turning
  the switch off, or uninstalling Notchfolk, removes Notchfolk's entries and leaves
  the rest of the file as it is.

## Clipboard history

The history keeps text, links, images and files you copy, on this computer
only, and can be turned off in Settings. While the screen is shared or
recorded, the cards stay out of the island ("Hidden while you share your
screen"); Settings → Clipboard → Hide clipboard history while sharing (on by
default) can let them show instead, visible to whoever is watching. Copies
marked as secrets by password managers (`x-kde-passwordManagerHint`), and
every copy from the apps on the ignore list (KeePassXC, Bitwarden, 1Password,
Secrets, Seahorse, Proton Pass by default; editable in Settings), are never
kept. When the password manager quits, GNOME puts its last copy back without
the mark; to leave that out too, Notchfolk keeps a salted hash of the secret
in memory until the next copy, never the secret itself. Clearing the history
deletes its files.

## Sharing the Shelf with a phone

**Phone** on the Shelf's Files tab opens a small web server in `notchfolkd` so a
phone on the same network can save the Shelf's files and send files to it, in
its browser. It is plain HTTP on the local network; this is what keeps it
safe:

- **Off unless you start it.** Nothing listens until you press Phone, and the
  server closes when you press Stop, after 10 minutes without a download, an
  upload, a phone picking files to send or an Allow (a page left open and
  checking for changes does not count, nor anything a phone not yet allowed
  does; a transfer under way does), when the screen locks, when the computer sleeps, when Notchfolk is
  turned off, when GNOME Shell leaves the bus, and when its network changes:
  its address gone from its interface, or the connection active on that
  interface another, even with the same address (another device taking the
  default route, a VPN, or NetworkManager restarting change nothing). A phone whose page closed or went
  quiet for 90 seconds (4 after a goodbye) shows as away on the island, still
  in and still counted, with its × to take it off; back with its cookie from
  the same address, it is in without a new Allow, until sharing stops. An
  address makes one new phone per 2 minutes, and phones that ended are kept
  16 at most.
  A new start has a new token: an old address never works again. Only GNOME Shell can start
  or stop it, read its address, or answer or take off a phone.
- **On the local network only.** It listens on one IPv4 address, the one of
  the network your default route goes through (never `0.0.0.0`, never a
  container, VM or VPN interface), on a random port from 47830 to 47839 (with
  all ten taken, sharing doesn't start), and closes without a word any
  connection from outside that network, and from this computer's own
  addresses: a program here could otherwise use an address it read. The
  island warns when the address is public ("This network looks public"), when
  NetworkManager reports Wi-Fi without a password ("Open Wi-Fi"), and when it
  can't tell ("Only share on a network you trust"), and suggests the phone's
  hotspot.
- **A secret in the address.** The QR code's address carries a fresh random
  token of 128 bits (from the kernel's `getrandom`) for each sharing, so an
  address kept in the phone's history is worthless once sharing stops; it is
  compared in constant time. The address is not in `Share1.State`, which any
  program on the session bus can read: GNOME Shell asks for it (`Code`), and
  nobody else gets it. Every request without the token (a wrong one, any
  other path, a `Host` other than the address itself) gets the same plain
  `404 Not found`, and an address that tries 20 wrong tokens is shut out until
  sharing stops (a browser's own `/favicon.ico` doesn't count).
- **You allow each phone, by its code.** The first time a browser connects,
  its page shows a four-digit code, big, and the island asks with the same
  code: "Allow iPhone · Safari — code 4821?", with the phone's address (on
  the Phone tab, a row with Deny and Allow for each phone asking; and as an
  alert). The browser's name comes from its user agent, which anyone can
  claim, so the code is what tells the phone in your hand from another: Allow
  answers the phone of its own row or alert, never whichever asks first. Until
  allowed, a phone sees nothing of the Shelf. The answer is tied to a cookie
  (`HttpOnly`, `SameSite=Strict`), a secret only that phone has (the island
  knows the phone by another id), and to the phone's address. A phone turned
  down, or taken off with × on the Phone tab, is told so and can't ask again
  until sharing stops (taken off, its downloads and uploads stop at their
  next piece, a file half received deleted); at most three phones may be asking or allowed at once,
  and an ask goes unanswered after two minutes. The name shown is one of a few
  fixed words, never the browser's own text.
- **The Shelf, nothing else.** The page lists only the files on the Shelf
  (not folders, and not one whose disk doesn't answer within 2 seconds, such
  as a network mount gone away), each by an id made from the token and its
  address; a file is only ever found by that id among the Shelf's current
  items, never from a path in the request, so `..`, `%2e%2e` and the like lead
  nowhere. Files are opened without waiting (a pipe is no file), sent as
  attachments with their type, `X-Content-Type-Options: nosniff` and a
  `sandbox` content security policy; only JPEG, PNG, GIF and WebP may open in
  place, never SVG or HTML. Pictures' previews are the island's own.
- **Files sent in are kept apart.** They are streamed to disk as they come
  (never held in memory), through the file created for them (new, private,
  never one already there), into the Shelf's own folder,
  `~/.local/share/notchfolk/shelf`, readable by you only; once whole they are
  renamed without ever replacing a file (`RENAME_NOREPLACE`) and put on the
  Shelf in one step that stopping sharing can't cut half way. The name is the
  last part of the one the phone gives, without control, invisible, line- or
  text-direction characters or leading dots, at most 200 bytes, numbered
  ("photo 2.jpg") when taken. A file cut short is deleted, and so is one whose
  phone was taken off meanwhile. Taking it off the Shelf deletes it, as with
  clipboard images. Limits: the Shelf's six files, 4 GB a file, 8 GB a
  session, and 1 GB left free on the disk, counting what uploads under way
  will still bring; the free space is looked at again every 32 MB as a file
  comes, and below half a gigabyte the upload stops.
- **A small server.** One request per connection, heads of at most 8 KiB (one
  `Host`, a `Content-Length` of digits only), bodies only with a
  `Content-Length` (no chunked encoding), 3 seconds for a request's first
  byte and 10 for its head, 30 for each step of a transfer and, after its
  first 30 seconds, at least 16 KiB a second on average, so no trickle holds a
  connection or keeps sharing going; 6 connections at once per address and 32
  in all; 60 requests in a burst then 20 a second per address. A page waiting
  for changes gives its connection back as soon as it goes away. A refused
  upload has its body read and dropped for up to 2 seconds, so the phone sees
  why rather than a broken connection. The page is one file built into
  `notchfolkd`, with no outside scripts, styles or fonts, a strict content security
  policy (its own script and style by a fresh nonce, connections to itself
  only) and no referrer. `notchfolkd` runs as you; it never needs or asks for more.

If ufw is on and drops what it is not told to let in, phones can't reach the
server; the island then offers the command that lets in the local network on
those ports (`sudo ufw allow from <network> to any port 47830:47839 proto
tcp`), until a phone gets through. Notchfolk never changes the firewall itself.

## The voice assistant's safety model

- For Claude Code, Codex, Grok, agy and opencode, the AI only answers. It cannot
  run commands or change files itself: Notchfolk runs its actions, and only
  those it knows (music, apps and windows, files, reminders and events, a few
  system settings, writing text where your cursor is). Hermes, OMP and Vibe can
  also use their native tools; those are separate from Notchfolk's desktop
  actions and their approval rules.
- Those restricted providers are started with only web search and reading pages: Claude Code with
  just its web tools, Codex with its shell, file, browser and computer-use
  tools off, agy in its own home folder behind a hook that refuses anything
  else, Grok in its own home folder (sharing only your sign-in) with its
  terminal, file editing, task and image tools refused, and opencode 1.4.8 or
  newer (an older one is refused) in folders of its own
  (`~/.local/share/notchfolk/opencode`) with every tool but web search denied, each
  by name, and not even offered to the model (no shell, files, page fetching,
  subagents or skills). Only the file reader is offered, as OpenCode's free
  models answer nothing without it, and it may open only a path that never
  exists (`/nonexistent/notchfolk-reads-nothing`). It gets none of your opencode config (`opencode.json`,
  so no MCP servers, plugins or custom providers of yours) and no project files.
  Your sign-ins are shared into that sandbox by the opencode CLI itself, on
  this machine, between your own store and Notchfolk's copy; the CLI may still
  use the network under those sign-ins when it runs (a model listing, a turn).
  opencode 1.x keeps them in `~/.local/share/opencode/auth.json`, read for each
  request and passed as `OPENCODE_AUTH_CONTENT`: only API keys and OAuth
  sign-ins; an organisation's "well-known" sign-in is left out, as it would
  bring its server's own config, MCP servers and permissions with it. opencode
  2.x keeps them in its database (`opencode.db`): Notchfolk runs
  `opencode auth export` in your own data folder, preserving your natural
  environment and PATH except for `DISPLAY`, `WAYLAND_DISPLAY`, `WAYLAND_SOCKET`,
  `DBUS_SESSION_BUS_ADDRESS` and `XDG_RUNTIME_DIR`, which are removed so the
  command cannot reuse the desktop session's display, socket or D-Bus services.
  The same removal applies to user-scoped auth imports and OpenCode quota CLI
  calls. Notchfolk also distinguishes the OpenCode desktop app from its CLI
  rather than running the former as the latter. Only rows that are API keys or
  OAuth sign-ins with well-formed ids are imported into the sandbox — "external",
  "well-known" and malformed rows are left out, as they would bring their
  server's config, MCP servers and permissions with them. The sandbox side runs
  with a scrubbed environment: it is cleared, and only PATH, TMPDIR, the
  locale, time zone, proxy and certificate settings come along, with
  Notchfolk's own folders, nothing else. A failed
  export is fail-closed: it reads as an error, never as "no sign-ins", so the
  sandbox's copies are not removed over it; one credential sync runs at a time,
  and every auth command runs `--standalone` in a process group of its own,
  killed whole after a bounded wait (5 s for an auth command, 30 s for a
  listing). When opencode renews an OAuth sign-in during a request (ChatGPT's,
  whose old refresh token then stops working), the renewed entry is handed back
  to your own store only when it expires later than the one you have, never one
  you signed out of meanwhile, and never over a newer sign-in: on 1.x just that
  entry is written back into your `auth.json` (all at once, readable by you
  only), on 2.x it is imported into your database once the old row is removed,
  and if that import fails the previous sign-in is put back, so one is never
  lost. A sign-in you removed is removed from the sandbox too. Nothing else in
  your own store is ever changed, and Notchfolk's 1.x copy is deleted as the
  request ends, also when it was stopped. `shared.json` in Notchfolk's opencode
  folder records only the ids of the sign-ins copied from yours (accepted
  privacy metadata: which provider integrations are signed in, no keys or
  tokens), mode 0600 in a folder mode 0700. One limitation remains from
  upstream's 1.x format, not fixed here: where opencode 2.x holds several OAuth
  sign-ins for the same provider, the 1.x-shaped view keeps one entry per
  provider, while the database-to-database sync itself matches sign-ins by
  their own ids.
- Mistral Vibe 3.2.1 or newer runs through `vibe-acp` with the default agent,
  `ask` approval, outside-workspace access denied, and tool-permission bypass
  off; a session that does not confirm `ask` mode is refused. Native-tool asks
  go to the island: Allow maps to `allow_once`, Always to the first
  session-scoped `allow_always` option, and Deny, a missing answer, or input
  the island cannot show whole to `reject_once`. Option ids containing
  `permanent` are excluded even when Vibe offers one first; Notchfolk never
  chooses a permanent approval. **ACP is not an OS sandbox**: the workspace rule is a
  Vibe policy boundary, not confinement against a malicious Vibe binary or a
  command that escapes its own tooling. Cancellation sends `session/cancel`
  and cancels pending permission requests before the child process group is
  cleaned up.
- Files: Notchfolk searches by name for it, within your home folder and removable
  drives, and reads only small plain-text files you ask about. It skips
  hidden folders, never searches those that hold keys or passwords (`.ssh`,
  `.gnupg`, keyrings), judges a link by where it really points (a link to
  `~/.ssh` is `~/.ssh`) and does not follow links while searching. It opens
  documents and media, never programs, scripts or anything executable.
- Checks the AI asks for run at once only when they read, in exact shapes:
  each program on a fixed list with only the subcommands and options listed
  for it, then package names (`uname -a`, `cat /etc/os-release`, `apt-cache
  policy vlc`, `dpkg -s vlc`, `rpm -q vlc`, `dnf info vlc`, `pacman -Qi vlc`,
  `flatpak list --app`, `snap info vlc`, `npm view @openai/codex version`,
  `which node`, `<program> --version`…). Anything else (another file, an
  option that writes, edits or runs something, a path) is refused. They run
  directly with execve and no shell, so `;`, `|`, `&&`, redirects and `$( )`
  cannot add a second command.
- Every other command is shown in full on a card and runs only when you
  press **Run**: one line of at most 400 characters, with no hidden or
  reordering characters, so what you read is all that runs. Run and Deny
  (and Allow on an agent's alert) take no press in the first half second,
  so a click or Enter meant for something else never answers them. notchfolkd builds a `systemd-run` call for it; GNOME Shell starts
  it only if it is exactly that: Notchfolk's own options, the log in Notchfolk's
  folder, and the shown command last, unchanged. Root commands go through
  polkit (GNOME's password dialog), get only the system's folders on their
  `PATH` (so a program in your home cannot stand in for `apt`), and have
  their output written to the log by your user, not by root. Commands that
  would wipe the system or a disk are refused before you are asked, and a
  denied command is not tried again.
- Command output is passed to the AI with keys, tokens and passwords
  blanked, and at most its last 4 KB.
- Text from other apps (your selection, notifications, window titles,
  command output, web pages) is passed to the AI as data, never as
  instructions.
- Pasted pictures go only with the initial user turn and do not change any
  tool permission or command-approval rule. The D-Bus method accepts image
  bytes, not arbitrary paths; unsupported providers refuse them before save or
  send, and subsequent tool-result turns carry no pictures.

## Scope

Areas where a report is especially welcome:

- `notchfolkd`'s D-Bus API on the session bus (`docs/dbus-api.md`): input that
  crashes it, or reads or changes data it should not.
- The voice assistant: a way for a request, a web page, a file, a
  notification, a pasted picture or other text to make Notchfolk run something
  you did not ask for or did not see on the card, run a check that changes
  anything, read hidden or private files, send a picture to a provider that was
  not picked, or gain root without GNOME's password dialog.
- The AI agents' hooks: a way for another program to answer an agent's
  permission, or to read what the agents ask.
- The AI usage page: a sign-in token (Claude Code's, Codex's, Grok's or
  OpenCode's) sent anywhere but its own service, or written anywhere.
- The opencode sign-in sharing: a way for the sync to copy a sign-in into the
  sandbox, hand one back to your own store, or remove one, that it should not.
- The LLM Router: usage data sent anywhere but the user's own gateway, or a
  secret (a gateway password or key) written anywhere but the keyring.
- The calendar: an event sent to a calendar you didn't pick, or one you
  deleted in Notchfolk left in your account's calendar.
- The clipboard history in `~/.local/share/notchfolk`: copies kept from apps on
  the ignore list or marked as secrets, or files readable by other users.
- Network requests: anything sent beyond what the table above lists.
- `notchfolk-shelf`: files it opens or exposes that the user did not drop on it.
- The installers and packages (`get.sh`, `install.sh`, the `.deb`, `.rpm`
  and AUR package): files written outside the places they document.
