# Security

AIR DOMINION is a single-player browser game. There is no account system and no player-data API in this repository.

## Report a problem

Open a GitHub issue on [cianetir/air-dominion](https://github.com/cianetir/air-dominion) or contact the maintainer through their GitHub profile. Please include the browser, what you clicked, and whether the failure was the wasm module, the page, or a workflow.

Do not open a public issue that contains a token, cookie, or private key. This tree must not contain secrets. `.env` files and `.grok/app-env.json` are gitignored.

## What we ask of changes

- Do not load remote scripts or aircraft models at runtime from an untrusted URL.
- Do not `eval` network content. The wasm module is the one produced from `crates/sim`.
- Keep dependencies pinned by the lockfile. Run `npm ci` in CI, not `npm install`.
- The Rust release profile aborts on panic. Do not add `unsafe` in the sim except the existing single-threaded FFI slot, and do not widen that without a comment that names the invariant.

## Known exposure

Anyone who can serve the static files can serve the game. That is expected for GitHub Pages. There is no server-side save.
