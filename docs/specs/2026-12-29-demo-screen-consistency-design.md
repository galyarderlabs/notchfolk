# Demo Screen Consistency

Status: Approved — shared preset

## Intent

Align the Look, Stage, and Assistant frames with the main Demo on mobile and desktop. The scope is only the `Screen` frame. Island zoom, `areaHeight`, content, and section behavior stay unchanged.

## Current state

- Main Demo uses `coast`, `framed`, the default `1160 × 580` frame, `narrowHeight={860}`, and Island `areaHeight={580}`.
- Look uses `moon` and an unframed screen; its glass blur also reads `moon.png`.
- Stage uses per-slide wallpapers, `height={520}`, the default `narrowHeight={584}`, and an unframed screen.
- Assistant uses `dawn`, `width={700}`, `height={520}`, `narrowHeight={520}`, an unframed screen, and Island `areaHeight={420}`.

## Decision

Export one preset from `site/components/Screen.tsx`:

```ts
export const DEMO_SCREEN = {
  wallpaper: 'coast',
  width: 1160,
  height: 580,
  narrowHeight: 860,
  framed: true,
} as const;
```

Use `<Screen {...DEMO_SCREEN}>` in Demo, Look, Stage, and Assistant. Child Island props remain section-specific.

Also:

- Point Look's glass blur source to `coast.jpg` so its backdrop matches the frame.
- Remove Stage's now-unused `slide.wallpaper` field and its `Wallpaper` type import.
- Keep the existing `Screen` sizing and ResizeObserver behavior unchanged.

## Components and data flow

`Screen.tsx` owns the shared frame preset. The four sections consume it. No store, API, or section-state changes are needed.

## Error handling

TypeScript checks the preset against the existing `Screen` props. No runtime fallback is added. A future preset change intentionally updates all four demos together.

## Verification

- Add `tests/site/demoScreen.test.js`. It must fail before the fix and assert the exact preset values plus usage by all four sections.
- Run `npm --prefix site run lint` (`tsc --noEmit`).
- Run `npm --prefix site run build`.
- Manually check mobile and desktop rendering. No visual claim is made without that check.

## Alternatives

- Direct prop edits were rejected because the same drift can recur.
- A new wrapper component was rejected as unnecessary abstraction.

## Open questions

None. Visual verification remains a manual pre-release step.
