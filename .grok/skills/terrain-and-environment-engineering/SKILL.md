---
name: terrain-and-environment-engineering
description: >
  Deterministic height field, runway, coast, and how the mesh must sample
  the same function the aircraft stands on.
---

# Terrain and environment engineering

## Skill name
terrain-and-environment-engineering

## Description
`crates/sim/src/terrain.rs` is the world. `height(x, z)` is a hash noise function with a flat runway, ocean to the west, and higher ground to the east. The renderer samples `ad_terrain_height` when it builds the mesh. If those diverge, the wheels float or sink.

## Scope
Runway box, field elevation, spawn, props (hangar, tower, trees), water plane, fog, and clouds. Not the aerodynamic model.

## Required technical knowledge
- `FIELD_Y` is 18. The runway covers x from −20 to 60 and z from −1300 to 1300. Spawn is about `(20, runway, 1000)` facing −Z, so takeoff rolls toward −Z.
- `in_runway` forces the field elevation. Do not add a bump on the concrete in the mesh shader.
- Ocean is west (negative x) and can sit below 0. Mountains rise to the east.
- The mesh uses a fixed segment count over about 16 km. That is a single grid, not clipmaps. Say so.
- Trees are instanced. Clouds are a handful of meshes moved slowly. They do not shadow the terrain in a volumetric sense.

## Workflow
1. Change height only in Rust.
2. Rebuild wasm and the terrain mesh (a reload is enough; the mesh is built at mount).
3. Run `runway_is_flat_concrete`, `ocean_is_west_and_mountains_east`, and `height_is_finite_and_deterministic`.
4. Screenshot the coast from the air start so the water line still meets the shore.

## Engineering standards
- The function is pure. Same `(x, z)` always returns the same height. No time argument.
- Do not allocate in `height`.
- Props sit on the sampled height, not on a hard-coded Y that only works at the tower.

## Testing requirements
- The three terrain tests.
- WASM smoke asserts `ad_terrain_height(20, 0) == 18`.
- A flight screenshot after any shore or runway move.

## Common failure cases
- A pretty vertex shader that displaces Y after the physics sampled the flat runway.
- Moving spawn without moving the runway, so the jet starts in the water.
- Infinite or NaN noise at the grid edge (`height_is_finite_and_deterministic`).

## Integration rules
Mission waypoints are positions in the same space. If you rescale the world, update `H_WPX/Y/Z` content in the sim, not only the mesh.

## Quality checklist
- [ ] One height function.
- [ ] Runway tests pass.
- [ ] Water does not z-fight the shore.
- [ ] Docs do not call the grid a virtual-texture terrain system.
