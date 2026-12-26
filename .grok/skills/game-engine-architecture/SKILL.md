---
name: game-engine-architecture
description: >
  AIR DOMINION module boundaries. Rust owns flight, combat, and missions.
  The browser only reads a shared float buffer and draws. Use before adding
  a system, a crate, or a host.
---

# Game engine architecture

## Skill name
game-engine-architecture

## Description
Keep the simulation authoritative and the renderer replaceable. AIR DOMINION is one game with two processes of thought: a fixed-step Rust core (`crates/sim`) and a Three.js WebGL2 host (`src/game`). They meet at a 768-float state buffer, not at ad-hoc JSON.

## Scope
- Where a new system lives.
- The FFI and buffer contract in `crates/sim/src/layout.rs` and `src/game/layout.ts`.
- Hosts: TanStack Start (`src/routes`) and the static Pages entry (`web/`).
- What must never cross the boundary (GPU resources, DOM, `three` types inside Rust).

## Required technical knowledge
- Fixed timestep with interpolation left to the host. The core steps at 1/120 s, at most five substeps, and refuses a frame delta above 0.05 s.
- C ABI exports in `ffi.rs`: `ad_boot`, `ad_select`, `ad_begin`, `ad_set_controls`, `ad_tick`, `ad_state_ptr`, `ad_state_len`, `ad_terrain_height`, `ad_version`.
- Single WASM memory. The host rebuilds its `Float32Array` if `memory.buffer` changes identity.
- Phase machine: parked, start, flight, land, dead. Status: running, win, fail.

## Workflow
1. Name the player-visible behavior.
2. If it changes physics, weapons, AI, or mission outcome, implement it in `crates/sim` and write a unit test there.
3. If the browser must see it, add a field to **both** layout files in the same index. Do not renumber existing fields.
4. Bump `ad_version` only for a breaking export change. Today it is 1.
5. Teach the host to read the new field. Do not recompute the rule in TypeScript.

## Engineering standards
- No rendering, audio, or input devices inside the crate.
- No second source of truth for hit points, fuel, or waypoint index.
- Hosts may interpolate visuals between ticks. They may not integrate forces.
- Quality presets change pixel ratio, shadows, and cloud visibility. They do not change the flight model.

## Testing requirements
- `cargo test --manifest-path crates/sim/Cargo.toml`
- `node --test tests/layout-contract.mjs tests/wasm-smoke.mjs`
- A browser pass that the menu appears and a mission can be launched.

## Common failure cases
- Duplicating stall, gear, or scoring logic in the HUD.
- Growing the state buffer on the JS side only.
- Ticking the sim on the menu, which walks the parked jet off the ramp.
- Importing `three` from a module the Rust tests would have to mock.

## Integration rules
Presentation engineers consume `SimHost.state()`. Simulation engineers never import `src/game`. Combat, AI, and aircraft data stay in the crate so a future wgpu host can replace Three.js without retuning missiles.

## Quality checklist
- [ ] New rule has one owner.
- [ ] Layout indices match, and `STATE_LEN` is still 768 unless both sides and the version changed together.
- [ ] Menu does not call `ad_tick`.
- [ ] Failure to load the wasm shows a sentence, not a blank canvas.
