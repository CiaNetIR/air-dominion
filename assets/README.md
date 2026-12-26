# Assets

AIR DOMINION does not ship scanned or borrowed aircraft.

What is in the game today:

- Jets are procedural meshes built in [`src/game/aircraftMesh.ts`](../src/game/aircraftMesh.ts) (lathed fuselage, tapered wings, gear, canopy). They read as aircraft. They are **not** production airframe models and must not be described as AAA assets.
- Terrain is a deterministic height field from the Rust core, meshed in [`src/game/environment.ts`](../src/game/environment.ts).
- The runway, hangar, and tower are simple authored geometry.
- Sky and water are custom GLSL `ShaderMaterial`s in that same file. Those are the shaders the browser actually runs.

[`shaders/`](shaders/) holds WGSL references for a future wgpu path. The running game does **not** compile them. WebGPU may be detected and reported in Settings; the picture stays on WebGL2 so a missing WebGPU adapter cannot blank the screen.
