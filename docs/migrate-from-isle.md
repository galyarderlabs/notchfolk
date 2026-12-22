# Migrating from Isle to Notchfolk

Notchfolk's rebranded installation ships `notchfolk-migrate-from-isle.sh` with the
package. Run it after installing Notchfolk to carry an existing Isle user's state
over in one run; `--dry-run` reports the operations without changing them.

## The identifiers it maps

The constants at the top of the script are the one place the names live; the
runtime rebrand must match them (and any change there is a one-line edit here):

| | Isle | Notchfolk |
|---|---|---|
| Extension UUID | `isle@zickrian.github.io` | `io.galyarderlabs.notchfolk` |
| Settings schema | `org.gnome.shell.extensions.isle` | `org.gnome.shell.extensions.notchfolk` |
| D-Bus names | `io.github.zickrian.isle.*` | `io.galyarderlabs.notchfolk.*` |
| Keyring service | `io.github.zickrian.isle` | `io.galyarderlabs.notchfolk` |
| Services | `isled.service`, `isle-mcp.service` | `notchfolkd.service`, `notchfolk-mcp.service` |
| Folders | `~/.local/share/isle`, `~/.config/isle`, `~/.cache/isle`, `~/.local/state/isle` | the same with `notchfolk` |

## What it does, in order

1. **Settings.** Every old key is read before any write. A generic key migrates
   only when Notchfolk has the same key and type and its current effective value
   equals the schema default. Isle's System keys use the explicit Vitals mapping
   below with the same guard. Non-default, missing, and different-type targets
   are preserved; malformed source values leave the target unchanged. Dropped
   keys are not copied. Values are validated in an isolated memory backend
   before the real write. A target dconf snapshot
   identifies explicit user values, including values equal to the default, and
   preserves them. If that snapshot cannot be read, settings migration skips
   rather than guessing which target values are safe to replace.
   If the old schema is already gone, the script reads one raw dconf snapshot and
   applies the same guards through Notchfolk's installed schema. It never bulk
   `dconf load` values into the target. Only root keys are considered; nested
   groups and values that fail isolated validation stay with the old schema.
   Reading one snapshot avoids early-pipe closes on large dumps and keeps every
   decision on identical data. If Notchfolk's schema is absent, raw keys are
   skipped rather than written without type information.
2. **Services.** The old user units are stopped, disabled and removed (backed
   up), so no two daemons answer at once; the new units start only if the
   rebranded build already installed them.
3. **D-Bus activation.** The old service files are removed once the rebranded
   ones exist, so nothing starts the old binary again.
4. **State.** The data, config, cache, state and doc folders move (rename, not
   copy): tasks, calendar entries, reminders, water and calorie history, app
   usage, clipboard history with its images, the shelf, `mcp.env`,
   `mcp-clients.json` and the MCP OAuth database all go with them. The data
   folder merges when the new install already created it: the new install's
   code and venv (`mcp/`, `mcp-venv/`) stay put, and an old file only replaces
   a fresh copy of the same name.
5. **Keyring.** The router's password, proxy key and session cookies are read
   from the old service name and stored under the new one (`secret-tool`;
   without it they stay put and signing in again replaces them). An entry is
   only cleared from the old service once the new one reads back with the same
   value, and the run reports how many entries it found, so a silent miss is
   visible.
6. **The old extension.** Only reported: the rebranded installer owns disabling
   and removing it, so the script never touches another installation's files.

### System → Vitals settings

| Isle key | Notchfolk key | Guard |
|---|---|---|
| `system-cpu` | `vitals-cpu` | Boolean target still at its default |
| `system-gpu` | `vitals-gpu` | Boolean target still at its default |
| `system-memory` | `vitals-memory` | Boolean target still at its default |
| `system-network` | `vitals-network` | Boolean target still at its default |
| `system-network-graph` | `vitals-graphs` | Boolean target still at its default |
| `system-interval` | `vitals-sample-seconds` | Integer target still at its default |
| `shortcut-system` | `shortcut-vitals` | String-array target still at its default |
| `system-enabled` | none | Skipped: Vitals has no master switch; page visibility is controlled by `hidden-pages` |

These mappings apply both when both schemas are installed and when only raw
`dconf` data remains. The raw fallback uses the same target-type/default guards
and has no bulk-load path that could bypass them or overwrite a non-default
Notchfolk value.

### Isle 1.9.1 additive settings

| Isle and Notchfolk key | Type and Notchfolk default | Migration behavior |
|---|---|---|
| `island-motion-ms` | Integer, 550 (range 250–1000) | Generic same-name migration with range and type validation |
| `agent-asks-codex` | Boolean, `true` | Generic same-name migration; off in Isle stays off only while the Notchfolk target is still at its default |

These are not special-case mappings. The ordinary guards preserve a chosen
Notchfolk value, an explicit target value equal to the default, a missing key,
and a different-type target. In particular, turning Codex permission cards off
does not disable Codex done alerts, and migration never rewrites that separate
`agent-alerts-codex` choice.

## Running it

```sh
notchfolk-migrate-from-isle.sh --dry-run   # report what would happen
notchfolk-migrate-from-isle.sh              # migrate
```

The installer puts the script in `~/.local/bin`, so the bare name works. It
refuses to run before the rebranded build is installed (its compiled settings
schema or its daemon is the check), moves state instead of copying it so nothing
is left behind under the old names, merges a target the installer already
created (its own files, or the new MCP code) instead of blocking the move, skips
anything else whose target already holds data (`--force` merges, after checking
both), and keeps removed service files in
`~/.local/state/notchfolk-migration-backup-<timestamp>` as the rollback path —
putting one back and `systemctl --user daemon-reload` restores it.

The env var names inside `mcp.env` are rewritten to the rebranded service's
(`ISLE_MCP_*` to `NOTCHFOLK_MCP_*`), with the file's values kept as they are and a
copy in the backup folder.
