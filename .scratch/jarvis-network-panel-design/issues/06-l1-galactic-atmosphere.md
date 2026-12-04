# 06: L1 galactic atmosphere: disc dust, galaxy fog, ambient glow, rim glow

**What to build:** The atmosphere layer that makes the panel read as a galaxy:

- **L1.1 disc-dust:** instanced log-spiral dust, one arm per tier wedge, that dims under focus.
- **L1.2 galaxy-fog:** breathing fog, densest mid-disc, with zero density inside the reserved centre radius.
- **L1.3 ambient-glow:** a breathing ambient light.
- **L1.4 rim-glow:** a band beyond the cluster ring, with its arc tinted on tier hover.

Each asset follows the path set by 01.

**Blocked by:** 02, 03, 04

**Status:** resolved

- [x] Each of L1.1 to L1.4 has a factory, an asset prototype, captures and passing contract checks
- [x] Dust arms follow the tier wedges from the layout maths
- [x] Fog density is zero inside the reserved centre radius, checked through the test hook
- [x] Hovering a tier tints its arc of the rim glow in the meta prototype
- [x] Reduced motion: no breathing or rotation; low tier: one fog card
- [x] Each stays within its budget; all are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `4c22d5d`).**

### What was built

- **L1.1 `l1-disc-dust`:** one instanced call, 4000 sprites on the high tier and 1500 on the low.
  - One log-spiral arm per tier wedge, taken from the layout maths.
  - Node-proven to stay inside its wedge and outside the centre.
  - "Rotation" is a slow flow along each arm. Turning the whole field would carry the arms out of their wedges.
  - Dims to 0.3 under any focus.
- **L1.2 `l1-galaxy-fog`:** ring cards, 2 on the high tier and 1 on the low.
  - The radial profile is zero up to r = 70, full from 180 to 300, and zero from 480 out.
  - Breathes on a 12 s cycle, and a hard shader mask cuts it at the centre radius.
  - Zero density inside the centre is checked through `metaPanel.probe('L1.2')`.
- **L1.3 `l1-ambient-glow`:** hemisphere, key and rim lights plus a faint emissive floor, breathing on a 12 s cycle.
  - The preview adds lit specimen stones; the panel builds it without them.
  - It uses Lambert and Phong materials, because Standard left a renderer texture behind after dispose.
- **L1.4 `l1-rim-glow`:** a band from 444 to 520 on y = 0, with its hue travelling over 60 s.
  - A hovered tier's arc eases toward `sigilNeon`.
  - In the meta prototype, hovering a tier tints exactly its arc. This is checked with a real pointer.

Under reduced motion nothing flows, breathes or shifts hue.

### Commands

From the prototype folder:

- `npm run build:asset <id>`, then open `dist/<id>.html`
- `npm run check <id>`
- `npm run capture <id>`
- `node scripts/check-meta-06.mjs` (27 checks)

### Shared-file edits

- Registry lines.
- L1 lines in `COMPOSITION`.
- Hook member `probe(code)`, merged alongside ticket 08's `centreScan`.

### Open problem

After this merge, `npm run check:meta` reported one failure on its first run. It passed 7 reruns. This matches the one-off failure seen after ticket 04's merge, so the check is flaky somewhere and is still unidentified.

The `check-meta-*` scripts and `check:meta` all write `dist/meta.approve-test.html`. Never run them in parallel.

### Waiting on the owner

L1.1 to L1.4 are `in review` at v1. Captures are in `captures/l1-*/`.
