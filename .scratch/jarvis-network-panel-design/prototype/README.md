# Galaxy Centre and Network Panel prototype

The code for the [spec](../spec.md). It never touches the original Jarvis layout prototype in
`.scratch/agentic-os-observability/prototype/`; its checksums are in `../original-prototype.sha256`.

## Commands

Run from this folder, after `npm install`.

- `npm run typecheck`: TypeScript over everything.
- `npm test`: the plain Node tests (`src/**/*.test.ts`), no browser. They hold every registered
  factory to the asset contract (handle shape, no change over time under reduced motion, dispose
  frees all it made), keep colours inside `src/look/`, and keep React and the DOM out of `src/assets/`.
- `npm run build`: typecheck, then one offline single-file page per built asset, `dist/<asset-id>.html`.
- `npm run build:asset <asset-id>`: that one page only.
- `npm run capture <asset-id>`: PNGs of every state × camera preset × size into `captures/<asset-id>/`.
- `npm run check <asset-id>`: the contract checks against the built page, offline, in Playwright.
- `npm run dev`: the dev server; open `/pages/asset.html#asset=<asset-id>`.
- `npm run direction-sheet [build|check|capture]`: the direction sheet (ticket 03), `dist/direction-sheet.html`,
  checked offline in both themes and captured into `captures/direction-sheet/`. Fragment `#theme=dark|light`;
  ready signal `html[data-ready="true"]`; test hook `window.directionSheet`.

## The shared look

`look` from `src/look/index.ts`: `colour(theme, name)` for every palette name (grouped in `PALETTE_GROUPS`),
`emissive {faint, glow, neon}`, `layers {base, bloom}`, `bloom {threshold, smoothing, intensity}`,
`defaults`, `effects.high|low` (what each tier switches on), and `textures.glyphAtlas | meander | starSprite`
(made lazily on first read, shared, never disposed by an asset). `look.glyph('Aries' | 'N' | 'VII' ...)` gives a
glyph's atlas cell and UV rect (v up). The textures are rasterised from vector paths in plain code: no canvas,
no font, no network.

An asset page's fragment: `#state=<name>&view=<name>&theme=dark|light&reduced=0|1&tier=high|low`.
Its ready signal is `html[data-ready="true"]`; its test hook is `window.assetPage` (`src/asset-pages/hook.ts`).

## Adding an asset

1. Make `src/assets/<asset-id>/factory.ts`: an `AssetFactory` (`src/contract.ts`), pure three.js,
   colours only through `look.colour(theme, name)`. Add any colour it needs to both themes in
   `src/look/palette.ts`, under its own heading.
2. Make `src/assets/<asset-id>/meta.ts` with `defineAsset({ id, version: 'v1', status: 'in review',
   approvedVersion: null, factory, props, states, views?, budget, animated })`.
3. In `src/registry.ts`, add its import under its layer's `// L<n>` heading, and its name under
   the same heading in `BUILT`. Nothing else there changes.
4. `npm test`, `npm run build:asset <asset-id>`, `npm run check <asset-id>`, `npm run capture <asset-id>`.

Only the owner sets `status: 'approved'` (with `approvedVersion` equal to `version`).

## Layout

| Path | What lives there | Owner |
|---|---|---|
| `src/data/mock.json` | A byte-identical copy of the existing prototype's mock dataset | shared, read-only |
| `src/layout/` | Pure layout maths: no three.js scene objects, Node-tested | ticket 02 |
| `src/contract.ts` | The asset contract, written once, and its runtime check | ticket 01 |
| `src/asset-meta.ts` | What an asset folder tells the registry (`defineAsset`) | ticket 01 |
| `src/look/` | The shared look: the only place colours are named | ticket 01 (stub), 03 (fill) |
| `src/registry.ts` | The asset registry: id, layer, version, approval status, approved version, factory | ticket 01, every asset ticket adds rows |
| `src/assets/<asset-id>/` | One folder per asset; its factory has no React and no DOM imports | one asset ticket each |
| `pages/asset.html` and `src/asset-pages/` | The one asset prototype page (R3F), built once per asset | ticket 01 sets the pattern |
| `pages/meta.html`, `src/meta/` | The meta prototype (vanilla three.js) | ticket 04 |
| `scripts/` | Build, capture and check scripts (Playwright) | ticket 01 sets the pattern |
| `captures/` | Playwright captures, for human judging | every asset ticket |

## Rules

- Source is TypeScript with erasable syntax only, so Node runs the tests directly.
- Colours are named only in `src/look/`.
- Tests check measured facts, never pixels.
- Only the owner sets an asset to `approved`. Agents leave each asset at `in review`.
