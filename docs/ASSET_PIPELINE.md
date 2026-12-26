# Asset pipeline

## Today

No glTF files are loaded. `src/game/aircraftMesh.ts` builds each jet from a lathe profile, wing boxes, tails, engines, a canopy, and gear. The lathe is rotated so the nose lies on local −Z.

Materials are `MeshStandardMaterial` (metal/roughness). There are no external textures. The runway uses a small canvas texture drawn in code.

Terrain vertices sample `ad_terrain_height` once when the world is created. See `assets/README.md`.

## If you add a model

1. Put original or MIT/CC0-compatible files in `assets/models/`.
2. Add a `LICENSE` note next to them naming the author and terms.
3. Keep a procedural fallback if the file fails to load.
4. Orient the nose to −Z before applying the sim quaternion.
5. Do not describe the result as AAA, photoreal, or a specific real airframe.

## Shaders

Live sky and water: GLSL in `src/game/environment.ts`.

Future wgpu references (not used by the running game): `assets/shaders/sky.wgsl`, `water.wgsl`, `pbr_lit.wgsl`.
