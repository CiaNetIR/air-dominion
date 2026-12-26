# Limitations

Honest scope for this repository. These are not scheduled promises.

## Rendering

- The frame is WebGL2 through Three.js r188. WebGPU may be detected. It is not used.
- `assets/shaders/*.wgsl` is reference material. The runtime does not compile it.
- Shadows are one directional map (`PCFShadowMap`), not cascaded shadow maps.
- Sky is a colored shader dome, not a physical atmospheric integration. Clouds are mesh clusters, not a volumetric ray march.
- No SSAO, no TAA, no bloom chain, no GPU particle system. Anti-aliasing is the WebGL multisample flag.
- Terrain is one height-field mesh of fixed resolution, not clipmaps or virtual textures. Trees are instanced. There is no general LOD graph.
- Aircraft are procedural stand-ins (lathe, boxes, simple materials). They are not production CAD or photogrammetry. Cockpits are camera positions, not modeled pits with clickable switches.
- Damage is mostly numbers plus smoke and fire flags, not deformable mesh or debris fields.

## Simulation

- Rate-command FCS plus a low-order aero set (lift slope, parasitic and induced drag, side force, a Mach number for the tape). Not blade-element aero, not a certified simulator, not CFD.
- Ground handling is a constraint and a brake, not a tire model with shimmy.
- The missile is a gameplay seeker with a limited turn rate. It is not a radar-simulation white paper.
- Four enemy slots. Policies are small and deterministic. No mission editor.
- No multiplayer, no persistence, no account.

## Audio and UI

- Procedural oscillators only. No recorded engines, no HRTF, no doppler implementation.
- Controls are documented and hard-coded. There is no full remap screen yet. Settings covers quality, volume, and unit labels.
- The performance line can show frame time. This document does not claim a measured 60/90/120 FPS target on any particular GPU. See `docs/TEST_REPORT.md` for numbers actually taken.

## Platform

- GitHub Pages depends on Actions being allowed to deploy. A green workflow file in git is not the same thing as a live site.
- The studio host includes TanStack Start so the in-chat preview and its production build keep working. That host is not required to understand the flight model.
