# Galaxy Centre and Network Panel prototype

The code for the [spec](../spec.md). The Jarvis layout prototype in
`.scratch/agentic-os-observability/prototype/` ships the newest released layout version (see
`layout/VERSIONS.md`) as its `jarvis-layout.prototype.html`, since layout v3 (the owner, 2026-12-07). Its
sources and the page before the panel (`jarvis-layout.pre-panel.html`) stay frozen; their checksums are
in `../original-prototype.sha256`.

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

- `npm run build:meta`: the meta prototype, one offline single-file page, `dist/meta.html`.
- `npm run check:meta`: builds it (and the test-only `dist/meta.approve-test.html`), then checks ticket 04's
  acceptance list in Playwright, offline: registry and stand-ins, every preserved element, keys, Hide, the
  centre, placement, theme, the SVG fallback without WebGL, and the original prototype's checksums.
- Inside the Jarvis layout: `META_LAYOUT=1440 node scripts/check-meta-15.mjs` (or `1024`) runs a meta check inside the newest layout version; `node layout/check-layout.mjs --meta` runs them all at both widths. See `layout/VERSIONS.md`.
- `npm run capture:meta`: PNGs of the meta prototype in both themes into `captures/meta/`.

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
| `src/effects/<effect-id>/` | One record per L9 effect (`defineEffect`): version and approval; drawn by the meta prototype | tickets 17, 18 |
| `src/overlays/<overlay-id>/` | One record per DOM overlay (`defineOverlay`): version and approval; built by `src/meta/` | ticket 19 |
| `layout/` | The Jarvis layout versions with the meta prototype in the centre region: build, checks, `VERSIONS.md` (how to make the next version), `versions/` (never overwritten). Not to be confused with `src/layout/`, the layout maths | ticket 20 |
| `scripts/` | Build, capture and check scripts (Playwright) | ticket 01 sets the pattern |
| `captures/` | Playwright captures, for human judging | every asset ticket |

## Rules

- Source is TypeScript with erasable syntax only, so Node runs the tests directly.
- Colours are named only in `src/look/`.
- Tests check measured facts, never pixels.
- Only the owner sets an asset to `approved`. Agents leave each asset at `in review`.

## The meta prototype

`pages/meta.html` and `src/meta/`: vanilla three.js, the network panel region alone at its Jarvis size (808 × 640).
Fragment: `#state=mock|day1&cat=dim|hide&focus=<id>&legend=on&theme=light|dark&tags=off`. Ready signal
`html[data-ready="true"]`; read-only test hook `window.metaPanel` (`src/meta/hook.ts`).

Every 3D asset is one line of `COMPOSITION` in `src/meta/compose.ts`. Until its registry record is `approved` at
its approved version, the page draws the line's grey stand-in (`src/meta/standins.ts`), tagged "<code> stand-in".
Once approved, it builds the real factory with `{ ...meta.props, ...entry.props?.(ctx), theme }`. An asset that
needs data adds `props: (ctx) => ({ ... })` to its own line; `ctx` (`src/meta/context.ts`) holds the layout, the
cartouches, the sigils and `elements(nodes)` and `worldOf(id, nodes)` for the placed stars, needs and notes.
Each frame, every asset's `update(dt, state)` gets reduced, tier, hover and focus (a node or tier id), isolate,
nodes (as sceneState() encodes them) and `reveal` (0 to 1). An instanced pick target names its elements in
`userData.ids[instanceId]`, any other in `userData.id`. `node scripts/build-meta.mjs --approve <ids>` builds a
test-only page that treats those ids as approved; the shipped `dist/meta.html` never does.
