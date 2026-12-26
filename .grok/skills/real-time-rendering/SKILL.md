---
name: real-time-rendering
description: >
  AIR DOMINION's live WebGL2 scene: tone mapping, shadows, sky, water,
  instancing, and quality presets. Three.js 0.188 APIs only.
---

# Real-time rendering

## Skill name
real-time-rendering

## Description
`mountGame` in `src/game/runtime.ts` owns the `WebGLRenderer`. The world is built in `environment.ts`. Jets are posed in `aircraftMesh.ts`. The sim quaternion is copied onto the mesh. Nose is local **−Z**, matching three.js when the fuselage lathe is rotated to point that way.

## Scope
- Renderer state, cameras, shadows, fog, sky, water, clouds, runway.
- Quality presets low / medium / high / ultra.
- What is actually implemented versus named in the product wish list.

## Required technical knowledge
- Three.js r188 removed `PCFSoftShadowMap`. Use `THREE.PCFShadowMap`. Soft shadows are a later shader, not a renamed enum.
- Output is sRGB with `ACESFilmicToneMapping` and exposure about 1.05.
- Default quality is medium: device pixel ratio capped near 1, shadow map 1024. Ultra may raise both. Do not default to ultra; software GL in preview will miss frames.
- Sky is a `BackSide` shader sphere that follows the camera. Water is a shader on a west-side plane. Trees are instanced. Clouds are simple clustered meshes, not a volumetric ray march.
- One shadow-casting directional light. This is not cascaded shadow maps. Do not document CSM as present.
- Aircraft materials are `MeshStandardMaterial` (metal/rough PBR on WebGL2). There is no SSAO pass, no TAA, and no GPU particle system beyond a few meshes for smoke and fire. Say so in limitations.

## Workflow
1. Read the sim pose (position, quaternion, gear, flaps, afterburner, smoke, fire).
2. Pose the visual. Do not integrate aerodynamics here.
3. Chase camera sits at `position - forward * distance + up * height` using the same forward as the body (−Z column of the basis).
4. Cockpit and tower cameras are explicit modes on V. They must not flip the A/D sign.
5. Screenshot the flight view after a change. A menu screenshot does not prove the scene.

## Engineering standards
- No hex colors in JSX. Tokens live in `src/styles.css`.
- Dispose geometries if you rebuild the world on a quality change. Do not leak on each preset click.
- Frustum culling stays at three.js defaults. Do not disable it globally.
- LOD is not a general system yet. Do not pretend the tree impostors are a LOD chain.

## Testing requirements
- Browser smoke on desktop and mobile: visible text, no uncaught exception.
- Flight screenshot shows a jet, runway or sky, and HUD that does not stack on itself.
- `window.__gameError` is unset after a successful mount.

## Common failure cases
- `PCFSoftShadowMap` throwing and killing the frame loop.
- Camera using +Z as forward so the chase cam sits on the nose.
- Sky depth writing and hiding the world.
- Rebuilding the terrain mesh every frame.

## Integration rules
Renderer code may sample `ad_terrain_height` while building the mesh. After that, height changes only if the core's function changes. Combat VFX read event slots in the state buffer; they do not run their own hit tests.

## Quality checklist
- [ ] Uses a current three.js shadow enum.
- [ ] Chase cam is behind the nose.
- [ ] Quality preset does not retune lift.
- [ ] Docs do not claim CSM, SSAO, or volumetric clouds.
