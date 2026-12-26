# AIR DOMINION — studio guide

This file is how game agents collaborate on AIR DOMINION. It does not replace the host workspace contract. Do not overwrite the sandbox `AGENTS.md`. Auth and database stay off. The preview must keep working.

## Product

A playable original combat flight sim. Not a clone of any commercial title. Not a mock menu. Procedural jets are stand-ins. The picture is WebGL2 even when WebGPU is detected.

## Who owns what

| Role | Owns | Must not |
| --- | --- | --- |
| Architect | Module boundaries, layout version | Let two agents invent two buffers |
| Rust / flight / systems | `crates/sim` | Import `three` or touch the DOM |
| Graphics | `runtime.ts`, `environment.ts`, `aircraftMesh.ts` | Integrate forces or retune `cl0` |
| Combat / AI | Sim weapon and bandit code | Score kills only in the HUD |
| UI | `AirDominion.tsx`, tokens in `styles.css` | Hex colors, emoji icons, 60 Hz React state |
| Audio | `audio.ts` | `stop()` before `start()`, unlocking outside the click |
| QA | Tests, screenshots, control signs | Invent a pass or an FPS number |
| DevOps | Workflows, Pages base path | Claim a URL without fetching it |
| Docs | `README.md`, `docs/` | Call WGSL or wgpu "the renderer" |

Skills with the working rules: `.grok/skills/` (`game-engine-architecture`, `rust-game-development`, `wasm-webgpu-development`, `real-time-rendering`, `wgsl-shader-engineering`, `flight-dynamics-simulation`, `aerodynamics-engineering`, `aircraft-systems-simulation`, `combat-gameplay-engineering`, `game-ai-engineering`, `3d-asset-pipeline`, `terrain-and-environment-engineering`, `game-audio-engineering`, `game-ui-ux-engineering`, `performance-optimization`, `game-testing-and-qa`, `github-devops-and-deployment`, `technical-documentation`).

## Locked contracts

- Nose is local −Z. +yaw is nose left. A commands +roll and +yaw. W is pitch up, not throttle.
- Player state starts at float 64. Yaw radians are player+50. Roll degrees (left wing down positive) are player+34. Do not renumber without both layout files and `tests/layout-contract.mjs`.
- Terrain height is only `crates/sim/src/terrain.rs`. Runway y is 18.
- Menu does not tick the sim. Flight ticks only while unpaused.
- `ad_version` is 1. Wasm loads from `${BASE_URL}sim/air_dominion_sim.wasm`.
- Settings text stays honest about WebGL2.

## Integration order

1. Agree the buffer field or the absence of one.
2. Land the sim test.
3. Land the host read.
4. Screenshot flight, not just the boot line.
5. Update limitations if the result is still a stand-in.

## Done means

Crate tests, clippy `-D warnings`, wasm smoke, typecheck, a flight frame, and A-banks-left. A plan, a shader reference, or a workflow file is not done.
