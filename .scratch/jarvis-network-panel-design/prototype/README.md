# Galaxy Centre and Network Panel prototype

The code for the [spec](../spec.md). It never touches the original Jarvis layout prototype in
`.scratch/agentic-os-observability/prototype/`; its checksums are in `../original-prototype.sha256`.

## Commands

Run from this folder, after `npm install`.

- `npm run typecheck`: TypeScript over everything.
- `npm test`: the plain Node tests (`src/**/*.test.ts`), no browser.

Tickets add their own scripts (build, capture, check) here.

## Layout

| Path | What lives there | Owner |
|---|---|---|
| `src/data/mock.json` | A byte-identical copy of the existing prototype's mock dataset | shared, read-only |
| `src/layout/` | Pure layout maths: no three.js scene objects, Node-tested | ticket 02 |
| `src/contract.ts` | The asset contract, written once | ticket 01 |
| `src/look/` | The shared look: the only place colours are named | ticket 01 (stub), 03 (fill) |
| `src/registry.ts` | The asset registry: id, layer, version, approval status, approved version, factory | ticket 01, every asset ticket adds rows |
| `src/assets/<asset-id>/` | One folder per asset; its factory has no React and no DOM imports | one asset ticket each |
| `pages/` and `src/asset-pages/` | Asset prototype pages (R3F) | ticket 01 sets the pattern |
| `pages/meta.html`, `src/meta/` | The meta prototype (vanilla three.js) | ticket 04 |
| `scripts/` | Build, capture and check scripts (Playwright) | ticket 01 sets the pattern |
| `captures/` | Playwright captures, for human judging | every asset ticket |

## Rules

- Source is TypeScript with erasable syntax only, so Node runs the tests directly.
- Colours are named only in `src/look/`.
- Tests check measured facts, never pixels.
- Only the owner sets an asset to `approved`. Agents leave each asset at `in review`.
