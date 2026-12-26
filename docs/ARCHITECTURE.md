# Architecture

AIR DOMINION splits authority from presentation.

```text
input (keys, pad, touch)
        |
        v
src/game/runtime.ts  --controls-->  wasm ad_set_controls / ad_tick
        |                                  |
        |                                  crates/sim  (forces, FCS, weapons, AI, missions)
        |                                  |
        |<----------- Float32Array --------+  768 floats, version 1
        |
        +-- Three.js WebGL2 scene (pose, sky, water, HUD DOM, Web Audio)
```

The TanStack route (`src/routes/index.tsx`) and the static host (`web/main.tsx`) both mount the same `AirDominion` component. Neither host contains gameplay rules.

## Simulation

`crates/sim` builds as `rlib` (tests) and `cdylib` (wasm). Modules:

- `math3` — vectors, quaternion integration, yaw/pitch/roll extraction.
- `terrain` — deterministic height, runway, coast.
- `aircraft` — three original specs (Vanguard, Lance, Hammer).
- `sim` — fixed-step body, systems, weapons, AI, missions.
- `layout` — the buffer map. Mirror: `src/game/layout.ts`.
- `ffi` — C exports and one sim slot. No wasm-bindgen.

Attitude is a rate-command flight-control law plus aerodynamic forces. It is not "key down, add Euler degrees." Linear motion integrates thrust, lift, drag, side force, and gravity. On the runway the body stays planted until rotate speed and a pull. See `docs/LIMITATIONS.md` for what this is not.

Step size is 1/120 s, at most five substeps, caller `dt` capped at 0.05 s.

## Presentation

- Renderer: `THREE.WebGLRenderer`, sRGB, ACES filmic tone map, `PCFShadowMap` (three.js r188 has no `PCFSoftShadowMap`).
- One directional shadow, fog, a GLSL sky dome, a GLSL water plane, instanced trees, a small cloud group.
- Jets: lathed fuselage, wings, tails, canopy, gear. Nose rotated onto local −Z so the sim quaternion applies directly.
- Cameras: chase (behind −Z forward), cockpit, tower. **V** cycles them.
- HUD writes `textContent` on `[data-k]` nodes.
- Quality presets change pixel ratio, shadow resolution, and cloud visibility. Default is medium. They do not change the flight model.
- WebGPU: `navigator.gpu` is reported. The canvas is still WebGL2. `assets/shaders/*.wgsl` is not loaded.

## Missions

0. Ferry Check — three waypoints, then land.
1. Coastal Intercept — three bandits, air start. The menu **Start** button launches this.
2. Airfield Defense — four enemies, a base hit-point pool.

Win and fail set the status field. The page opens the debrief and can return to the hangar.

## Audio

`AudioBus` unlocks on the launch click. Engine tone follows N1 and speed. One-shots call `start` before `stop`. There is no sample bank and no HRTF panner.

## Deploy shapes

| Host | Command | Notes |
| --- | --- | --- |
| Studio preview | `npm run dev` | TanStack Start, port contract of the studio |
| Studio production | `npm run build` | Nitro output for the studio deployer |
| GitHub Pages | `npm run build:pages` | `dist-pages/`, Vite base `/air-dominion/` |
