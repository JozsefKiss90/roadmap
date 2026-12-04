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

**Status:** ready-for-agent

- [ ] The asset contract is written once and every asset factory is checked against it
- [ ] The asset registry lists each asset's id, layer, version, approval status (not started, in review, changes requested, approved) and the approved version id
- [ ] A stub shared look is the only place colours are named; the void backdrop reads its colours from it
- [ ] The void backdrop factory has no React and no DOM imports
- [ ] The void backdrop asset prototype has camera presets, a state stepper, a theme switch, a reduced-motion switch and a ready signal, and the URL fragment selects state and view
- [ ] Playwright captures every state at fixed sizes and views, for human judging
- [ ] Contract checks pass: the page reaches ready; every state renders with no console error and no network request; reduced motion leaves no running animation; the low tier renders; after dispose, geometry and texture counts are back to baseline
- [ ] The prototype opens offline from its built file
- [ ] The void backdrop is set to "in review" in the registry
