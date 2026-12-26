---
name: github-devops-and-deployment
description: >
  CI, GitHub Pages, and the rule that a workflow file is not a live URL.
  AIR DOMINION's public repo is cianetir/air-dominion.
---

# GitHub, DevOps, and deployment

## Skill name
github-devops-and-deployment

## Description
Two delivery paths exist. The studio preview and Vercel use TanStack Start (`npm run dev`, `npm run build`). GitHub Pages uses `vite.pages.config.ts`, base `/air-dominion/`, output `dist-pages/`. CI builds the wasm itself. Do not assume a committed wasm is fresher than the source.

## Scope
`.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `npm run build:wasm`, `npm run build:pages`, and repo hygiene.

## Required technical knowledge
- Actions: `dtolnay/rust-toolchain` with `wasm32-unknown-unknown`, `Swatinem/rust-cache` on `crates/sim`, Node 22, `npm ci`.
- Clippy is `-D warnings`. Formatting is `cargo fmt --check`.
- Pages: `actions/upload-pages-artifact` on `dist-pages`, then `actions/deploy-pages`. The environment is `github-pages`. The site is a project site, so the Vite `base` must be `/air-dominion/`.
- `import.meta.env.BASE_URL` is how the wasm URL stays correct. Absolute `/sim/...` will 404 on Pages.
- Secrets do not belong in the repo. Tokens stay in the environment that pushes. Never print `GH_TOKEN`.
- Ignore `node_modules`, `target`, `dist`, `dist-pages`, `public/__grok`, and the platform skill packs. Do commit the eighteen project skills.

## Workflow
1. Local: fmt, clippy, test, wasm smoke, typecheck, `npm run build:pages`.
2. Commit in small conventional commits. `main` should build.
3. Push. Watch the Actions tab.
4. Enable Pages to deploy from GitHub Actions if the API or settings require it.
5. Open `https://cianetir.github.io/air-dominion/` and confirm the menu, not a 404 and not a MIME error on the module script.

## Engineering standards
- Do not force-push `main`.
- Do not commit `.env` or `.grok/app-env.json`.
- A failed Pages job is reported as failed. Do not substitute the studio preview URL and call it the website.

## Testing requirements
- CI workflow is valid YAML and references files that exist.
- After deploy, an HTTP fetch of the Pages URL returns the game document. A workflow success badge without that fetch is not verification.

## Common failure cases
- Base `/` on a project site, so assets load from the domain root and the module script comes back as HTML.
- `npm run build` (Nitro) in the Pages job. Pages needs the static config only.
- Claiming the deployment when the repository was only created locally.

## Integration rules
DevOps does not fork the sim to "make CI faster" by deleting tests. Cache dependencies; do not skip clippy.

## Quality checklist
- [ ] CI runs fmt, clippy, cargo test, wasm build, layout/wasm smoke, typecheck, pages bundle.
- [ ] Pages base path is `/air-dominion/`.
- [ ] Live URL checked with a real request, or the gap is stated.
- [ ] No secrets in the tree.
