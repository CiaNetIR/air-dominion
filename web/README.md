# Browser host

The playable client lives in [`src/game`](../src/game). Two hosts share it:

- **Studio / Vercel** — TanStack Start in [`src/routes/index.tsx`](../src/routes/index.tsx). This is what `npm run dev` serves.
- **GitHub Pages** — this folder. `npm run build:pages` bundles `main.tsx` with base path `/air-dominion/` and copies `public/sim/air_dominion_sim.wasm`.

Do not put gameplay rules in either host. The Rust crate owns flight, combat, and missions.
