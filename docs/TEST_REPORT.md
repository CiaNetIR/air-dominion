# Test report

Recorded 2026-12-26 in the studio workspace. Commands were actually run. Nothing below is a target we only hoped for.

## Rust

Toolchain: `rustc 1.99.0`.

```text
cargo fmt --manifest-path crates/sim/Cargo.toml
cargo clippy --manifest-path crates/sim/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path crates/sim/Cargo.toml
```

Format and clippy completed with exit code 0 (warnings denied).

`cargo test` — 15 passed, 0 failed:

- `math3::tests::positive_roll_rate_drops_left_wing`
- `math3::tests::positive_yaw_rate_matches_skill_yaw`
- `math3::tests::yaw_zero_faces_negative_z`
- `math3::tests::positive_pitch_rate_raises_nose`
- `sim::tests::aileron_left_increases_yaw_and_banks_left`
- `sim::tests::air_start_has_energy`
- `sim::tests::gun_can_damage_enemy`
- `sim::tests::pitch_up_raises_nose`
- `sim::tests::cold_start_rolls_and_rotates`
- `sim::tests::stall_increases_at_high_alpha`
- `sim::tests::state_buffer_is_finite`
- `sim::tests::fuel_burns_in_flight`
- `terrain::tests::height_is_finite_and_deterministic`
- `terrain::tests::ocean_is_west_and_mountains_east`
- `terrain::tests::runway_is_flat_concrete`

## Web contract

`node --test tests/layout-contract.mjs tests/wasm-smoke.mjs` — 2 passed, 0 failed.

The wasm smoke air-starts, holds full left stick for 80 steps at 1/120 s, and requires yaw to increase by more than 0.05 rad and roll degrees to exceed 8. Runway height at `(20, 0)` is 18. Module version is 1.

`npm run typecheck` (`tsc --noEmit`) — exit 0.

`@tanstack/react-start` resolved to 1.170.1 (above the 1.168.60 security floor).

## Builds

`npm run build:pages` — exit 0. Output `dist-pages/`. The bundle fetches `/air-dominion/sim/air_dominion_sim.wasm`. The wasm file is copied into `dist-pages/sim/` (about 61 KB).

`npm run build` — exit 0. Nitro vercel preset. Migrate skipped because `DATABASE_URL` is unset. Chunk-size notes are warnings, not failures.

## Browser

Dev server smoke (`node scripts/browser-smoke.mjs` against the studio preview):

- Desktop 1280×800 and mobile 390×844 both HTTP 200, title AIR DOMINION, canvas present, no horizontal overflow, no console errors, no page errors, no brand warning.
- Body text is the main menu (Coastal combat wing / Start / Hangar), not the boot line.

Production preview (`npm run preview:restart`, then a waited load): the menu rendered, including the WebGL2 sentence. An immediate smoke snapshot raced the dynamic import and only saw "Spooling the flight core" (no console error, canvas not mounted yet). That race is a snapshot timing gap, not a missing module. After the wait, Start / Hangar / Missions / Settings were on screen.

Control probe after **Start** (Coastal Intercept, air start), holding A for 500 ms:

- yaw change `+0.221` rad (nose left)
- roll `+0.661` rad (left wing down)
- speed `177.4`

Checklist node was present and sat below the instruments (top about 616 px in a 720 px view; IAS at about 114 px).

## Performance (one sample, not a target)

Headless Chromium, medium preset, WebGL2, during that intercept:

- about 20 fps
- about 0.00 ms in the sim step
- 93 draws
- about 73k triangles

This is a software-GL preview figure. It is not a measured 60 fps result on a desktop GPU. Do not quote it as one.

## GitHub

Remote: https://github.com/CiaNetIR/air-dominion (public, `main`).

Run `51939291395` on commit `e4753e1` — **CI success**. Both jobs passed: Rust (fmt, clippy `-D warnings`, 15 tests, wasm32 release) and Web (wasm smoke, typecheck, Pages bundle). Earlier pushes failed in `npm ci` until `lru-cache@11.6.8` was added to the lock. That failure is fixed on this commit.

Pages workflow `51939291348` built the site and uploaded the artifact, then **deploy failed**:

```text
Failed to create deployment (status: 404)
Ensure GitHub Pages has been enabled:
https://github.com/CiaNetIR/air-dominion/settings/pages
```

Creating the Pages site from this environment returned `403 Resource not accessible by integration`. The token can push code and run Actions. It cannot turn Pages on. The live URL was requested and is not serving the game until Pages is set to **GitHub Actions** in that settings page. Do not treat https://cianetir.github.io/air-dominion/ as verified.

