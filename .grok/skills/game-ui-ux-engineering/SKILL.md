---
name: game-ui-ux-engineering
description: >
  AIR DOMINION menu, hangar, briefing, HUD, pause, and settings.
  Military-instrument tone, design tokens, no emoji icons.
---

# Game UI and UX

## Skill name
game-ui-ux-engineering

## Description
The shell is `src/game/AirDominion.tsx`. Screens are menu, hangar, briefing, flight, pause, settings, and results. The HUD is DOM over the canvas, updated by `data-k` attributes so React does not re-render every frame.

## Scope
Layout, type, contrast, the checklist line, touch controls, and honesty in the settings paragraph. Not flight physics.

## Required technical knowledge
- Tokens in `src/styles.css`: ink `#0c1210`, panel `#141c18`, paper `#e7f0e6`, mist `#93a89a`, amber `#e3a008`, alert `#d4523e`, line `#2a3a32`. JSX uses `bg-ink`, `text-paper`, `text-amber`, not raw hex.
- Fonts: Barlow Condensed for display, IBM Plex Sans for body, via `@fontsource`.
- The visible menu control that starts a fight is labeled **Start**. Automated QA clicks that word. Do not rename it without updating the controls test.
- HUD regions: objective top-left, heading and warnings top-right, instruments at `top-28` so they clear the titles, checklist centered above the bottom bar on `md` and up, weapons bottom-left, radar bottom-right.
- Touch stick is `md:hidden` and writes `pilotTouch`. It uses the same sign as keys: stick left is positive roll.
- Buttons are at least 44px (`min-h-11`) and use `cursor: pointer` from the base stylesheet.

## Workflow
1. Sketch the screen in the existing panel language. Do not invent a second palette.
2. If a readout is per frame, add a `data-k` node and set `textContent` from `runtime.ts`. Do not `setState` at 60 Hz.
3. Check 390px width. The stick must not cover the only way to pause (Esc / P still exist; add a visible pause control if touch has no keyboard).
4. Screenshot menu and flight.

## Engineering standards
- No emoji as icons.
- No "click here" copy. Use the control name.
- Settings must keep the sentence that the renderer is WebGL2.
- Pause must not tick the sim (`screen === flight && !paused`).

## Testing requirements
- Browser smoke, desktop and mobile, no horizontal overflow, no console error.
- Checklist element `[data-k=check]` exists during flight because the runtime writes it every frame.
- Keyboard focus styles stay visible (`focus-visible:outline-amber`).

## Common failure cases
- Instrument blocks overlapping the heading.
- A checklist only in Rust text and missing from the DOM, so the hint never appears.
- Hex colors that drift from the token when the theme changes.
- A modal that does not return to the hangar after the debrief.

## Integration rules
UI reads the buffer and calls `GameApi`. It does not decide kills or stall. Remapping beyond the current key table is not a full settings page yet; do not advertise "fully remappable" until the bindings are data and a test can rebind A.

## Quality checklist
- [ ] Start, Hangar, briefing, pause, settings, debrief all reachable.
- [ ] HUD regions do not overlap at 1280px.
- [ ] Mobile has a stick and throttle.
- [ ] Copy stays original fiction.
