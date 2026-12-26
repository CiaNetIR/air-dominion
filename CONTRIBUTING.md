# Contributing

AIR DOMINION is original fiction. Do not add aircraft, maps, HUD art, or names taken from commercial combat flight games.

## Where work goes

- Flight, weapons, AI, and missions: `crates/sim`. Add a unit test with a number.
- Pixels and input: `src/game`. Do not reimplement lift in TypeScript.
- If the page must see a new value, add the same index to `crates/sim/src/layout.rs` and `src/game/layout.ts`.
- Reference WGSL in `assets/shaders/` does not change the picture. Live sky and water are GLSL in `src/game/environment.ts`.

## Before you open a pull request

```bash
cargo fmt --manifest-path crates/sim/Cargo.toml
cargo clippy --manifest-path crates/sim/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path crates/sim/Cargo.toml
npm run build:wasm
node --test tests/layout-contract.mjs tests/wasm-smoke.mjs
npm run typecheck
```

If you touched controls, hold **A** in the chase view. The nose and the left wing must go left. Positive yaw and positive roll degrees mean left. See [docs/CONTROLS.md](docs/CONTROLS.md).

Update [docs/LIMITATIONS.md](docs/LIMITATIONS.md) when a system is still a stand-in. Do not describe procedural jets as finished models, and do not describe the WebGL2 view as wgpu.

## Commits

Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `ci:`). Keep `main` buildable.

## Agents

Humans and agents share [AGENTS.project.md](AGENTS.project.md). Specialist notes live in `.grok/skills/*/SKILL.md`.
