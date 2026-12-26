---
name: performance-optimization
description: >
  Frame budget for AIR DOMINION. Measure before you claim 60 FPS.
  Quality presets and the fixed sim step are the levers that exist today.
---

# Performance optimization

## Skill name
performance-optimization

## Description
The target is a stable frame rate on a desktop GPU. The project does not claim 60, 90, or 120 FPS as measured on a named machine unless `docs/TEST_REPORT.md` contains that measurement. The HUD can show a frame-time readout (`data-k="fps"`). That number is what you quote.

## Scope
Sim step cap, draw submission, shadow map size, pixel ratio, instancing, and allocations. Not gameplay tuning disguised as optimization.

## Required technical knowledge
- The sim runs at 1/120 with at most five steps and a 0.05 s clamp. A stalled tab will hitch once, then continue. Do not "catch up" for a full second.
- Medium preset: pixel ratio cap 1, shadow map 1024, clouds on. Low drops shadows or clouds as implemented in `setQuality`. Read the function before describing it.
- Terrain is one mesh. Rebuilding it is acceptable on load, not per frame.
- Trees are `InstancedMesh`. A new prop scatter should be instanced too.
- `renderer.info` can supply draw calls and triangles. Record them if you cite them. Memory from `performance.memory` is Chromium-only and must be labeled as such.
- Dynamic resolution scaling is not a general system. Do not claim it.

## Workflow
1. Reproduce the hitch with the FPS line visible.
2. Change one lever.
3. Read the FPS line for several seconds of flight, not the menu.
4. Write the machine, preset, and number into the test report. "Feels smooth" is not a result.

## Engineering standards
- No allocation inside `ad_tick` or the JS pose loop if you can avoid it. Reuse `THREE.Vector3` objects the way the runtime already tries to.
- Do not disable frustum culling to fix a missing mesh.
- WASM release builds use `opt-level = s`. Do not switch to `z` or `3` without a size or time note.

## Testing requirements
- The frame loop still runs after the change (`__flying` or a moving IAS).
- Cargo tests still pass. A faster jet is not an optimization.
- Quote only numbers you just recorded.

## Common failure cases
- Ultra preset as the default, then a software GL preview that never finishes a frame.
- Shadow map 4096 on a 390px phone.
- Building a new `Float32Array` view every frame even when `memory.buffer` is stable. `SimHost.state()` already caches the view.

## Integration rules
Quality never changes `Spec` or the step rate. If a low preset must reduce sim rate, that is a design change and needs a test, not a silent `dt` hack.

## Quality checklist
- [ ] Default preset is medium.
- [ ] Any FPS number in docs has a preset and a date.
- [ ] No unbounded particle list.
- [ ] Sim step is still capped.
