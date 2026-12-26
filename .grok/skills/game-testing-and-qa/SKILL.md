---
name: game-testing-and-qa
description: >
  What AIR DOMINION must prove before a change is done: Rust tests,
  WASM smoke, control signs, and a real browser screenshot.
---

# Game testing and QA

## Skill name
game-testing-and-qa

## Description
A green typecheck is not a flight test. The crate has unit tests. Node loads the wasm. A browser session has to click **Start**, hold A, and show the nose moving left.

## Scope
`cargo test`, clippy, `tests/layout-contract.mjs`, `tests/wasm-smoke.mjs`, `window.__controlsTest`, `scripts/browser-smoke.mjs`, and the production preview.

## Required technical knowledge
- `__controlsTest` exposes `getYaw`, `getSpeed`, `getRoll`, `setKeys`, `setSteer`. Positive roll is left wing down. `setKeys` replaces the keyboard set. Hold keys inside one `eval`, because a separate keydown command never reaches the set.
- The menu button text is exactly `Start` and it air-starts Coastal Intercept.
- W is pitch, not throttle. Air start speed is already above 0.1, so the W speed check passes without treating W as thrust.
- A must increase yaw by more than about 0.05 rad and roll must go positive. If A yaws right, flip one sign and retest. Do not flip mesh, camera, and stick together.
- Screenshots live under `screenshots/` and are not committed. The test report quotes the verdict instead.
- `browser-smoke` covers desktop and mobile. Read both images. White-on-white and overlap are invisible to the JSON.

## Workflow
1. Run crate tests and the two Node tests.
2. With the dev server up, run the controls batch against the preview origin the studio uses.
3. Run `node scripts/browser-smoke.mjs` and look at both PNGs.
4. After `npm run build`, smoke the production preview with the dev JSON as `--baseline`.
5. Paste command results into `docs/TEST_REPORT.md`. Do not round a failure into a pass.

## Engineering standards
- No `#[allow(dead_code)]` to hide a broken system.
- No snapshot that only checks the boot string "Spooling the flight core". Wait until the canvas exists.
- Flaky timeouts get a longer hold, not a deleted assertion.

## Testing requirements
See workflow. The minimum bar for a flight change is the aileron Rust test plus the wasm smoke plus one browser A-hold.

## Common failure cases
- Screenshot taken during the dynamic import, before the menu.
- Asserting D increases world +X and calling that "right."
- Updating `layout.ts` and not `layout.rs`, which `layout-contract` catches.
- Declaring Pages live because the workflow file exists.

## Integration rules
QA does not retune `cl0` to make a test pass. If cold start fails, the dynamics engineer fixes the force or the test's honest expectation.

## Quality checklist
- [ ] 15 crate tests, or the new count, all passing.
- [ ] WASM smoke passes.
- [ ] A banks left in the browser probe.
- [ ] Both smoke screenshots were looked at.
- [ ] Test report matches the commands you ran.
