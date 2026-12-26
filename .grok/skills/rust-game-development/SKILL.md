---
name: rust-game-development
description: >
  Rust standards for the AIR DOMINION sim crate: ownership, FFI slot,
  clippy as a gate, and panic-on-abort release builds.
---

# Rust game development

## Skill name
rust-game-development

## Description
`crates/sim` is a `cdylib` plus `rlib` named `air_dominion_sim`. Library tests run on the host. The browser receives the wasm32 release build. There is no wasm-bindgen layer; the C ABI is the API.

## Scope
Modules: `math3`, `terrain`, `aircraft`, `sim`, `layout`, `ffi`. Public surface is the `no_mangle` exports plus `Sim` for tests.

## Required technical knowledge
- Edition 2021. Release profile: thin LTO, `opt-level = "s"`, one codegen unit, `panic = "abort"`.
- The global sim is an `UnsafeCell` behind a small `Slot` with an explicit `unsafe impl Sync`. `OnceLock<UnsafeCell<_>>` is not `Sync`. Do not "fix" that with a mutex on the hot path unless you have a measured race. The host calls exports from one JS thread.
- Methods that look like `Add` were renamed `plus`, `minus`, and `hamilton` so clippy `-D warnings` stays clean. Do not implement `Add` just to regain the operator unless the semantics match the trait.
- Hash constants use numeric separators (`1_274_126_177`).

## Workflow
1. Change the crate.
2. `cargo fmt --manifest-path crates/sim/Cargo.toml`
3. `cargo clippy --manifest-path crates/sim/Cargo.toml --all-targets -- -D warnings`
4. `cargo test --manifest-path crates/sim/Cargo.toml`
5. `npm run build:wasm` and re-run `tests/wasm-smoke.mjs`.

## Engineering standards
- No `unwrap` on player input. Invalid control floats are clamped.
- No unbounded `Vec` growth per shot. Projectiles are a fixed table (`PROJ_N`).
- Prefer indices over holding borrows across `write_state`.
- Keep `Default` for `Sim`.
- Do not silence a lint with `#[allow]` unless the comment names the invariant.

## Testing requirements
Every force, weapon, or mission change needs a `#[test]` that asserts a number, not a log line. Control-sign tests live next to the dynamics (`aileron_left_increases_yaw_and_banks_left`).

## Common failure cases
- Borrowing `player` and `say` at the same time.
- Assuming wasm has a filesystem or `println` the host will see.
- Shipping a debug wasm. The Pages build must copy the **release** artifact into `public/sim`.

## Integration rules
JS reads floats. Do not export `String`. Messages are integer ids mapped in `src/game/layout.ts` (`MESSAGES`). Terrain height is queried both by the sim and by `ad_terrain_height` so the mesh cannot invent a different field.

## Quality checklist
- [ ] `cargo fmt --check` is clean.
- [ ] Clippy denies warnings on all targets.
- [ ] Tests pass on the host and the wasm smoke still sees version 1.
- [ ] No new crate dependency without a one-line reason in the PR.
