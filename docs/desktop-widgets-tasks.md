# Desktop Widgets — tasks

[Design and scope](desktop-widgets-plan.md) · Release target pending

Work through DW-01 first. After DW-02, the editor, styling and providers can
progress independently. Attach test results to the relevant PR before checking
off a task.

## Verification

The prototype was exercised in GNOME Shell 46.0 / Mutter 46.2 in headless
Wayland at scale 1, with one 1280 × 720 display and again with a second
1024 × 768 display. The extension loaded through its normal entry
point with a real Wayland window. The smoke test covered stacking, Show Desktop,
the desktop menu entry, pointer drag, arrow-key moves, per-monitor placement,
PlayPause dispatch with fixture data,
Done, Cancel, Overview, the Shell unlock-dialog mode and repeated toggles.

| Environment | Result |
| --- | --- |
| GNOME Shell 46 Wayland | Passed the headless smoke test above |
| GNOME Shell 47, 48, 49, 50 and 51 | Untested |
| X11, desktop icon extensions and hardware mixed-scale hotplug | Untested |

## DW-01 — Prove desktop placement

- [x] Mount a clock in a headless GNOME session. The layer is a sibling above
      the wallpaper group inside Mutter’s window group. It avoids allocating
      input to empty space and disconnects its restack listener on teardown.
- [ ] Verify window overlap, Show Desktop, empty-space right-click, desktop
      icons, workspace switching, Overview and lock/unlock. Check that card
      input cannot reach a window above it or consume unrelated gestures.
- [ ] Record pass, fail or untested for Shell 46, 47, 48, 49, 50 and 51.
      Document any compatibility branches and resolve placement or privacy
      failures before committing to the editor.

## DW-02 — Build the lifecycle and layout model

- [x] Add the opt-in preference, manager and Shell adapter. Repeated toggles
      must leave one layer when enabled and zero actors or listeners when off.
- [ ] Define provider registration, supported sizes, preview data, update and
      cleanup. Test two instances sharing a source and one failing independently.
- [x] Implement pure grid rules for snap, bounds, collisions, first free cell
      and resize. Test exact fits, panel offsets, negative monitor origins,
      fractional scaling, a full grid and a work area smaller than one cell.
- [ ] Validate and round-trip versioned GSettings layouts. Test malformed input,
      duplicate IDs, unknown types, restart, disable/re-enable and confirmed reset.
- [ ] Reflow after resolution changes and hotplug. Verify reconnect restores
      saved positions and unplaced cards remain recoverable.

## DW-03 — Make the layout editable

- [x] Add desktop menu and shortcut entry points. Remove both on disable.
- [ ] Build gallery previews with size selection, keyboard navigation and a
      clear message when no valid placement exists.
- [x] Support add, drag, keyboard move, resize and remove in a draft. Highlight
      valid cells and restore the previous position after a rejected drop.
- [ ] Test Done, Escape, lock during drag and monitor removal during editing.
      Verify only Done commits edits and no focus or pointer grab remains.
- [x] Confirm normal mode locks movement while keeping card controls usable.

## DW-04 — Style and accessibility

- [ ] Apply the plan's geometry, light/dark palette and monochrome option.
      Check bright and dark wallpapers, long labels and enlarged text.
- [ ] Profile wallpaper-only blur against a solid surface with one and five
      cards. Record hardware, idle CPU and frame times while dragging. Keep
      blur optional and fall back to solid if unsupported or expensive.
- [ ] Test accessible names, focus order, visible focus, high contrast and
      reduced motion. Complete a full edit using only the keyboard.

## DW-05 — Connect the first providers

Test every size listed in the plan with fixtures and a live Shell session.

- [ ] Clock — change 12/24-hour format and timezone, then suspend and resume.
- [ ] Calendar — verify month rollover, leap day and different first weekdays.
- [ ] Now Playing — switch players, test play/pause and skip, then close the
      player. Verify the island stays in sync and missing artwork has a fallback.
- [ ] Battery & Devices — test AC power, charging, device removal, no battery
      and a real zero reading.
- [ ] AI Usage — verify multiple providers, missing plan, unavailable quota,
      stale data and reset times. Confirm 30% used stays labeled as used.
- [ ] Restart the daemon and verify recovery without duplicate subscriptions
      or requests. Confirm gallery previews never trigger live account queries.

## DW-06 — Release checks

- [ ] Run the extension CI suite with
      `node --experimental-default-type=module --test tests/extension/*.test.js`,
      lint and schema validation. Verify the packaged extension loads the new modules.
- [ ] Repeat DW-01 on the packaged build. Record Shell version, session type,
      scale, monitor count and result. Include mixed-scale hotplug and lock during playback.
- [ ] Test upgrade with widgets off. Compare idle work against the previous
      build and check Shell logs after repeated enable/disable cycles.
- [ ] With widgets on and off, alternate long and short karaoke lines while
      a timer runs. Confirm the main pill shrinks, artwork and wave stay at
      opposite edges and the timer remains in the split pill.
- [ ] Document setup, editing, reset, supported environments and known limits.
      Update release notes only after the compatibility results are reviewed.

### Desktop card styling

The six desktop cards now use distinct surfaces and layouts. Calendar shows
Notchfolk events. Weather shares the island’s configured forecast and shows
current conditions, today’s range when available, and a forecast on wider cards.
AI Usage and Battery & Devices show meters for live values.
The desktop showcase uses fixture data.

## Follow-up backlog — outside the first milestone

- [ ] System Monitor and Timer & Focus — audit existing data sources,
      refresh intervals and location consent before adding providers.
- [ ] Notifications and Quick Controls — define redaction and action permissions.
- [ ] GitHub Activity and Sticky Notes — decide account access and local storage.
- [ ] Per-workspace layouts and automatic dimming — define workspace removal
      behavior and test contrast when windows gain focus.
- [ ] MCP — specify read scopes and separately authorized layout changes.
- [ ] Custom providers — review trust boundaries before loading external code.
