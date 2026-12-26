---
name: wgsl-shader-engineering
description: >
  Rules for WGSL in AIR DOMINION. Reference shaders live in assets/shaders
  and are not the shaders the browser compiles today.
---

# WGSL shader engineering

## Skill name
wgsl-shader-engineering

## Description
WGSL is the language a future wgpu backend will use. The shipping sky and water are GLSL strings inside `src/game/environment.ts`. Editing only a `.wgsl` file does not change the picture.

## Scope
- `assets/shaders/sky.wgsl`, `water.wgsl`, `pbr_lit.wgsl`.
- The live GLSL pair, which must stay in sync in spirit (sun direction, horizon color) but is the source of truth for pixels.
- Binding layouts, full-screen triangles, and PBR terms that are safe to copy later.

## Required technical knowledge
- WGSL `@group` / `@binding`, `vec3<f32>`, and `@builtin(position)` as a struct member.
- Naga and wgpu reject several GLSL habits: implicit casts, `texture2D`, and unbound samplers.
- The reference PBR shader uses GGX, Smith geometry, and Schlick fresnel. Roughness is perceptual, not alpha-roughness squared until inside `distribution_ggx`.
- Do not invent a `wgpu` version API. Check the crate docs before adding a dependency.

## Workflow
1. If the player must see the change this week, edit the GLSL in `environment.ts` and screenshot.
2. If you are preparing the wgpu port, update the matching `.wgsl` and say in the PR that it is not compiled.
3. Keep sun direction a uniform, not a magic constant duplicated with a different axis.
4. Never claim the WGSL file "runs in the browser" until a renderer loads it and a frame proves it.

## Engineering standards
- Comment the first line of every `.wgsl` file with "Reference only" until it is wired.
- No unbounded loops over the terrain in a fragment shader.
- Prefer a full-screen triangle (three vertices) over a quad with an index buffer.
- Derivatives and `dpdx` are fine in fragment scope only.

## Testing requirements
- Visual: screenshot after any GLSL edit.
- WGSL is not typechecked in CI yet. Do not add a fake "shader test passed" line. A later port should run `naga` or `wgpu` shader validation in CI.

## Common failure cases
- Shipping a shader that samples a missing binding and blanks the canvas.
- Converting the live sky to WGSL while the renderer is still WebGL, which throws on compile and leaves a black background.
- Using `gl_FragColor` in WGSL.

## Integration rules
Shader authors do not change aerodynamic coefficients to "make the wing look better." Material color is presentation. Damage darkening may read `dmg_*` fields; it does not write them.

## Quality checklist
- [ ] Live pixels come from the file you actually edited.
- [ ] Reference WGSL still says it is not compiled, or a test proves it is.
- [ ] No shader compile error in the browser console.
