---
name: technical-documentation
description: >
  Honest docs for AIR DOMINION. Separate what runs from what is only
  a reference shader or a wish-list feature.
---

# Technical documentation

## Skill name
technical-documentation

## Description
Docs live in `docs/` and the root `README.md`. They are part of the product. A feature that exists only in a comment is not implemented. A feature that exists in code but is a stand-in must be named as a stand-in.

## Scope
`README.md`, `docs/ARCHITECTURE.md`, `docs/CONTROLS.md`, `docs/LIMITATIONS.md`, `docs/ASSET_PIPELINE.md`, `docs/TEST_REPORT.md`, `assets/README.md`, `AGENTS.project.md`.

## Required technical knowledge
- The live renderer is WebGL2. WGSL under `assets/shaders/` is not compiled by the game.
- Jets are procedural. There is no claim of parity with any commercial combat flight title.
- Test reports paste real command output or an honest summary with counts from a command you ran in that session. Do not invent FPS.
- Control docs match the HUD: A bank left, D bank right, W pitch up, S pitch down, Q/E rudder, Shift/Ctrl throttle, Space guns, R missile, G gear, F flaps, B airbrake, C countermeasures, X brake, 1 battery, 2 ignite, V camera, Esc or P pause.

## Workflow
1. After a behavior change, update the doc that players or the next engineer will read.
2. If a system is partial, add it to `docs/LIMITATIONS.md` in the same change.
3. Keep the test report's date and commands.
4. Prefer short tables for key bindings and buffer fields. Do not fork a second layout table that can drift; point at `layout.rs`.

## Engineering standards
- No trademarked aircraft, map, or mode names.
- No "production-ready military sim" language.
- Mark reference material "not loaded by the runtime."
- The studio contract in `AGENTS.project.md` does not replace the host workspace rules. It tells game agents how to collaborate.

## Testing requirements
- A doc-only change does not need a flight test.
- A doc that states a new control sign is lying unless the wasm smoke or the browser probe matches it.
- Links to source paths should exist.

## Common failure cases
- README says wgpu while Settings says WebGL2.
- Test report copied from a previous session with a different pass count.
- Limitations deleted to make the project look finished.

## Integration rules
Every specialist updates the one doc they own when their contract changes. The architect checks that README, limitations, and Settings still agree.

## Quality checklist
- [ ] README says what to fly and what is not in the build.
- [ ] Limitations list renderer, assets, audio, and aero scope.
- [ ] Test report matches the latest commands.
- [ ] No commercial-sim identity.
