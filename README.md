# AIR DOMINION

Original browser combat flight simulator. Rust runs the aircraft, weapons, and missions. The browser draws them with Three.js on WebGL2 and plays procedural audio.

This is not War Thunder and not a Gaijin product. No aircraft, map, UI, or trademark from that game is used here. The goal is a playable foundation: menu, hangar, cold start or air start, flight, a fight, landing or a loss, and a debrief.

## Fly

1. **Start** — air start into Coastal Intercept.
2. **Hangar** — pick the AD-29 Vanguard, AD-16 Lance, or AD-44 Hammer, read the brief, then **Cold start** or **Air start**.
3. **A** banks and turns left. **D** banks and turns right. **W** pitches up. **S** pitches down. **Q / E** rudder.
4. **Shift** adds throttle. **Ctrl** takes it off. **Space** guns. **R** missile. **C** countermeasures.
5. Cold start: **1** battery, **2** ignite, then throttle. **G** gear, **F** flaps, **B** airbrake, **X** wheel brakes.
6. **V** cycles the camera. **Esc** or **P** pauses. The debrief returns you to the hangar.

Touch screens get a stick plus throttle and gun buttons. Settings change the quality preset and say, plainly, that the picture is WebGL2.

## What is real

| System | Where it lives | Status |
| --- | --- | --- |
| Forces, FCS, stall, gear, fuel | `crates/sim` | Playable game model, not a flight-manual certificate |
| Guns, missiles, four bandits, three missions | `crates/sim` | Gameplay seeker and fixed tables |
| State shared with the page | 768-float buffer | Rust and TypeScript indices are tested |
| Picture | `src/game` Three.js r188 | WebGL2, ACES, one shadow map, GLSL sky and water |
| WebGPU / WGSL | Settings text, `assets/shaders` | Detected only. Those shaders are not compiled |
| Jets | Procedural meshes | Stand-ins with a nose, wings, and gear. Not finished airframe art |
| Audio | Web Audio oscillators | Engine, gun, and warning tones. No sample library |

Details and gaps: [docs/LIMITATIONS.md](docs/LIMITATIONS.md). Structure: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Keys: [docs/CONTROLS.md](docs/CONTROLS.md).

## Build

The flight core needs a stable Rust toolchain with the `wasm32-unknown-unknown` target.

```bash
cargo fmt --manifest-path crates/sim/Cargo.toml --check
cargo clippy --manifest-path crates/sim/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path crates/sim/Cargo.toml
npm run build:wasm
npm ci
node --test tests/layout-contract.mjs tests/wasm-smoke.mjs
npm run typecheck
npm run build:pages
```

- `npm run dev` serves the TanStack Start host used by the studio preview.
- `npm run build:pages` writes a static site to `dist-pages/` with base path `/air-dominion/` for GitHub Pages.
- `npm run build` is the Nitro/TanStack production build used by the studio deployer. It is not the Pages artifact.

## Repository

Public project: [github.com/cianetir/air-dominion](https://github.com/cianetir/air-dominion).

GitHub Actions (`.github/workflows/ci.yml`) formats, lints, tests, compiles the wasm, typechecks, and bundles the Pages site. `.github/workflows/pages.yml` deploys that bundle when GitHub Pages is allowed to use Actions. Do not treat a workflow file as proof that the site is up. See the latest [test report](docs/TEST_REPORT.md).

## License

[MIT](LICENSE). Original code and procedural art in this repository are covered by that license. Do not add assets you cannot license the same way.
