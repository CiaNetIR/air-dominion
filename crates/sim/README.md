# air-dominion-sim

Flight, systems, weapons, AI, and missions for AIR DOMINION.

```bash
cargo test --manifest-path crates/sim/Cargo.toml
cargo build --manifest-path crates/sim/Cargo.toml --release --target wasm32-unknown-unknown
```

Copy the release wasm to `public/sim/air_dominion_sim.wasm` (`npm run build:wasm` does both).

The browser contract is the C ABI in `src/ffi.rs` and the float layout in `src/layout.rs`. Do not add a wgpu or DOM dependency to this crate.
