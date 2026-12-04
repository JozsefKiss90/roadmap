# 01: Asset pipeline tracer bullet: the void backdrop end to end

**What to build:** One asset, L0.1 void-backdrop, goes through the whole asset path the other assets will follow. It is a pure three.js factory that honours the asset contract and is listed in the asset registry. It has its own R3F asset prototype page, its Playwright captures, and its per-asset contract checks. The owner can open the page, turn the void, switch the theme, step through its states and see its approval status. Stub the shared look so the factory takes its colours from there. Ticket 03 fills in its real values.

Model the asset prototype page on the obelisk-r3f obsidian asset page: its own entry, a URL fragment that selects the state and the view, and the capture scripts. Follow the spec's "Asset prototypes (R3F)" and "Testing Decisions" sections.

The asset contract, from the spec:

```ts
interface AssetHandle {
  group: THREE.Group;
  update(dt: number, state: AssetState): void;
  setTheme?(theme: 'light' | 'dark'): void;
  pick?: THREE.Object3D[];
  dispose(): void;
}
interface AssetState {
  reduced: boolean; tier: 'high' | 'low';
  hover?: string | null; focus?: string | null; isolate?: string | null;
  nodes?: Record<string, { status: 0|1|2; live: 0|1|2|3; hidden?: boolean }>;
}
type AssetFactory = (props: AssetProps, look: SharedLook) => AssetHandle;
```

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The asset contract is written once and every asset factory is checked against it
- [x] The asset registry lists each asset's id, layer, version, approval status (not started, in review, changes requested, approved) and the approved version id
- [x] A stub shared look is the only place colours are named; the void backdrop reads its colours from it
- [x] The void backdrop factory has no React and no DOM imports
- [x] The void backdrop asset prototype has camera presets, a state stepper, a theme switch, a reduced-motion switch and a ready signal, and the URL fragment selects state and view
- [x] Playwright captures every state at fixed sizes and views, for human judging
- [x] Contract checks pass: the page reaches ready; every state renders with no console error and no network request; reduced motion leaves no running animation; the low tier renders; after dispose, geometry and texture counts are back to baseline
- [x] The prototype opens offline from its built file
- [x] The void backdrop is set to "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `2438fca`).** What was built, all in `.scratch/jarvis-network-panel-design/prototype/`:

- **Asset contract** (`src/contract.ts`): the contract types, plus a runtime check for handle shape, motion signature and disposables.
- **Asset helpers** (`src/asset-meta.ts`): `defineAsset`.
- **Registry** (`src/registry.ts`): all 48 spec ids. Each asset keeps its own data in its own `meta.ts`.
- **Shared look** (`src/look/`): a stub, and the only place colours are named. A test enforces that.
- **Void backdrop factory** (`src/assets/l0-void-backdrop/`): no React, no DOM.
- **Asset prototype page** (`pages/asset.html` and `src/asset-pages/`): one generic R3F page for every asset. It has camera presets, a state stepper and theme, reduced-motion and tier switches. The URL fragment `#state=&view=&theme=&reduced=&tier=` selects the state and view. The ready signal is `html[data-ready="true"]`, and the test hook is `window.assetPage`.
- **Scripts:** build, capture and check, all run offline.

To open it: `npm install && npm run build:asset l0-void-backdrop`, then open `dist/l0-void-backdrop.html`.

To check it: `npm test`, `npm run typecheck`, `npm run check l0-void-backdrop` (14 contract checks), `npm run capture l0-void-backdrop`.

**Waiting on the owner:** L0.1 void-backdrop, `in review` at v1. Its captures are in `captures/l0-void-backdrop/`.
