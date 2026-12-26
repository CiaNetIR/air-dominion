---
name: wasm-webgpu-development
description: >
  How AIR DOMINION ships WASM and why the picture is WebGL2 even when
  WebGPU is present. Use before touching ffi.rs, wasm.ts, or a GPU backend.
---

# WASM and WebGPU

## Skill name
wasm-webgpu-development

## Description
The flight core is `wasm32-unknown-unknown` with exported memory and C functions. The picture is Three.js WebGL2. WebGPU is detected (`navigator.gpu`) and reported in Settings. It is **not** the renderer. WGSL files under `assets/shaders/` are references for a later backend.

## Scope
- Building and loading `public/sim/air_dominion_sim.wasm`.
- Version gate (`ad_version() === 1`).
- Honest fallback copy when WebGPU is missing or unused.
- What a real wgpu port would have to replace.

## Required technical knowledge
- `import.meta.env.BASE_URL` prefixes the wasm URL so GitHub Pages (`/air-dominion/`) and the studio host (`/`) both resolve `sim/air_dominion_sim.wasm`.
- Instantiation imports are empty. Do not add WASI.
- `memory` must be exported or the host throws "Flight core is missing its memory export".
- A wgpu-on-wasm stack was rejected for this delivery: binary size, adapter flakiness in headless preview, and a 4 GB sandbox. Replacing Three.js is allowed only when a machine can show a non-blank frame without a plugin.

## Workflow
1. Change Rust, run `npm run build:wasm`.
2. Confirm `tests/wasm-smoke.mjs`.
3. If the export signature changes, update `SimExports` in `src/game/wasm.ts` in the same commit.
4. Leave Settings copy truthful. Never say the frame is wgpu output.

## Engineering standards
- One wasm module. No dynamic linking.
- Load errors become `onError` text. The canvas must not sit black with a swallowed rejection.
- Context loss: the host should surface it. Do not spin a reload loop.

## Testing requirements
- Node instantiates the wasm with `{}` imports and checks terrain height at the runway `(20, 0) == 18` and that positive roll input yaws left.
- Browser: DevTools or `window.__gameError` stays empty after Start.

## Common failure cases
- Copying the debug wasm, or forgetting to copy it at all, so Pages 404s the module.
- Calling `ad_tick` before `ad_boot`.
- Claiming WebGPU because `navigator.gpu` exists while the renderer is `WebGLRenderer`.

## Integration rules
The graphics engineer may add a second renderer behind the same `mountGame` hooks. The sim engineer does not link `wgpu` into the crate until that renderer is the one players see and a screenshot proves it.

## Quality checklist
- [ ] Release wasm is what `public/sim` contains.
- [ ] Base URL is not hard-coded to `/`.
- [ ] Settings still says WebGL2.
- [ ] A failed compile or fetch shows a sentence.
