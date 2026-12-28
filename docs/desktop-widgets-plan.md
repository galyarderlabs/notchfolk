# Desktop Widgets — plan

**Release target pending · [Implementation checklist](desktop-widgets-tasks.md)**

Let users glance at the calendar, weather, playback and AI usage on
the GNOME desktop without opening the island. Take visual cues from macOS
Tahoe's translucent cards while respecting GNOME's scale, input and accessibility
settings. Desktop Widgets starts on with Calendar, Weather, Clock and
Battery & Devices in a two-by-two grid at the upper left of the primary display.

## First use

1. Open **Edit Desktop Widgets** from the desktop menu or the shortcut.
   The gallery also opens with an empty layout.
2. Search the gallery at the bottom of the display or pick a category. Each
   preview uses the widget’s desktop rendering with sample data. Drag onto the
   wallpaper, or click a preview to use the first free cell.
3. Drag existing cards or move them with arrow keys. The gallery steps aside
   while dragging and an outline shows where the card fits. Cancelling a drag
   preserves the last valid position. Resizing and removal affect the draft.
4. **Done** saves the draft and locks positions. **Escape** discards it and
   restores focus. Outside edit mode, playback controls still work and empty
   desktop space retains GNOME's normal clicks and gestures.
5. Turning widgets off preserves the layout. Resetting it is a separate,
   confirmed action.

## Layout and appearance

Use logical pixels within each monitor's work area. A cell is 160 px with a
16 px gap. A span of n cells measures 176n − 16 px. Start with a 24 px corner
radius. Let GNOME apply display scaling once.

| Size | Cells | Logical pixels | Example |
| --- | --- | --- | --- |
| Small | 1 × 1 | 160 × 160 | Date and today’s agenda |
| Medium | 2 × 1 | 336 × 160 | Artwork, track and controls |
| Large | 2 × 2 | 336 × 336 | Artwork and playback controls |

Use translucent surfaces with a subtle border and shadow, full-color and
monochrome styles, and light, dark and high-contrast palettes. Evaluate wallpaper
tint and optional wallpaper-only blur after profiling. Honor reduced motion for
placement and removal. Dimming when an app has focus is optional and must keep
labels legible.

## Desktop behavior and first technical decision

Prototype one clock before building the gallery. Verify that a reactive card
can sit above the wallpaper and below windows, including when desktop icon
extensions are active. Check Show Desktop, Overview, lock and monitor changes
on GNOME Shell 46–51, the range in [metadata](../gnome-extension/metadata.json).

| State | Expected behavior |
| --- | --- |
| Desktop or Show Desktop | Show cards on every workspace, behind windows. |
| Overview | Hide cards and release editor input until exit. |
| Lock or unlock dialog | Cancel edits, hide all content and stop input immediately. Restore only in the user session. |
| Monitor disconnected | Temporarily place displaced cards in free cells on the primary display. Keep the original coordinates for reconnection. |
| No space left | Keep unplaced cards in the editor with a reason. Never overlap or silently delete them. |

If stacking or input isolation fails, record the affected Shell versions and
revisit the design before proceeding. An always-on-top overlay would obscure
applications. Blur failure alone can fall back to the solid surface.

## Implementation boundaries

- Put the manager, Shell layer adapter, grid rules, editor and providers under
  `gnome-extension/src/desktopWidgets/`. Keep [widgets.js](../gnome-extension/src/widgets.js)
  for shared island controls. Isolate version-specific Shell access in the adapter.
- The manager owns actors, subscriptions and teardown. Each provider declares
  its type, supported sizes, preview, update and destroy behavior. Use sample
  data in previews. A failed provider affects only its own card.
- Store enablement, style and a versioned layout in GSettings. Persist instance
  ID, provider type, size, monitor identity, grid column and row. Keep runtime
  data, credentials and artwork out of settings. Validate on load and preserve
  unknown entries for recovery. Keep temporary reflow separate from saved positions.
- Subscribe to existing state only while needed. Avoid per-card polling, extra
  account requests and background work when disabled. Desktop layout must never
  change the main karaoke pill's width or the secondary activity strip.

## First provider set

Source references are relative to [gnome-extension/src](../gnome-extension/src/).
Reuse data and rules while giving each card its own actors.

| Provider | Sizes | Starting point | Required behavior |
| --- | --- | --- | --- |
| Calendar | S | `calendarRules.js`, daemon state | Show the date and first event of the day. |
| Weather | S, M, L | `weather.js` shared watcher | Show the configured location and conditions, with forecast on wider cards. |
| Now Playing | S, M, L | `playback.js`, `pages/media.js` | Follow the island's player, show idle state and enable only supported controls. |
| AI Usage | S, M, L | `pages/usage.js`, daemon state | Label percent used, plan and reset when available. Never infer a plan or quota. |
| Clock | S | Local time | Analog face following GNOME’s clock. |
| Battery & Devices | S, M | Daemon system state | Main battery or first device, with more devices on Medium. |
| Photos | S | User-selected local source | Show one picture or rotate through a folder. |
| Notes | S, M, L | Local widget setting | One editable note shared by Notes cards. |
| Reminders | S, M, L | Daemon reminders and tasks | Upcoming and incomplete items. |
| Focus Timer | S, M | Daemon timer | Current phase and time remaining. |
| System Vitals | S, M | Daemon vitals | CPU, memory and disk usage. |
| Water and Calories | S | Daemon daily logs | Today’s total and configured goal. |
| Prayer Times | S, M | Daemon prayer schedule | Next prayer for the configured location. |

## Delivery boundary

The first milestone includes this catalog, the editor, saved layouts and
compatibility checks in the [task list](desktop-widgets-tasks.md). The proposed
version depends on the prototype results. Notifications, quick controls, GitHub activity, per-workspace layouts,
MCP and third-party providers are follow-ups with separate privacy and
permission decisions.
