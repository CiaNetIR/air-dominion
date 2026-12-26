---
name: 3d-asset-pipeline
description: >
  How AIR DOMINION builds aircraft and props. Procedural meshes are
  stand-ins. Do not describe them as finished AAA models.
---

# 3D asset pipeline

## Skill name
3d-asset-pipeline

## Description
There is no glTF library in the shipping build. `buildJet` constructs a fuselage with `LatheGeometry` rotated so the nose is −Z, then wings, tails, nacelles, canopy, and gear. That is intentional until an original or clearly licensed glTF set exists.

## Scope
`src/game/aircraftMesh.ts`, materials, control-surface motion, and the rules in `assets/README.md`. Future glTF files belong under `assets/models/` with a license note in the same folder.

## Required technical knowledge
- three.js r188 geometry APIs. Compute normals after you move vertices.
- `poseJet(roll, pitch, yaw, flaps, gear, ab)` is visual surface deflection on top of the body quaternion. Do not also roll the root mesh.
- Metal and roughness live on `MeshStandardMaterial`. Textures, if added, must be original. No ripped cockpit plates, roundels of real air forces, or War Thunder UV sheets.
- The hangar uses the same builder as flight so the jet you pick is the jet you fly.

## Workflow
1. If you only need a better silhouette, edit the lathe profile and screenshot hangar plus flight.
2. If you introduce a file format, add a loader with an error string, a budget (triangles, texture size), and a fallback to the procedural jet so a 404 does not blank the game.
3. Write the triangle budget into `docs/ASSET_PIPELINE.md`.
4. Never label the result "photoreal" or "AAA" in UI copy.

## Engineering standards
- Share geometries across instances where the mesh is identical. The player jet can be unique because gear and flaps move.
- Dispose on `destroy()`.
- Keep the nose on −Z. A model that faces +Z will fly backwards and invert the chase cam.

## Testing requirements
- Visual screenshot in hangar and in flight.
- A unit-level check is optional; the layout tests do not cover meshes. Do not fake one.
- If a loader is added, a test should reject a missing file without throwing an uncaught promise.

## Common failure cases
- Lathe along +Y left unrotated, so the nose is up and the jet looks like a rocket.
- Gear animation that translates the whole airplane.
- Dropping a downloaded "free" model with no license file.

## Integration rules
Art does not own hitboxes. The sim uses radii on `Spec`. If a mesh grows a lot, tell the sim engineer so gun hits still feel fair, but do not move the hit sphere inside the renderer.

## Quality checklist
- [ ] Nose is −Z.
- [ ] License is obvious for every external file.
- [ ] UI and docs call procedural jets stand-ins.
- [ ] Destroy path disposes geometries you created.
