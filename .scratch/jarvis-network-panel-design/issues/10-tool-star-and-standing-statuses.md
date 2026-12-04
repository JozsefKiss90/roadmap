# 10: Tool star with its standing statuses (L5.1, L6.1 to L6.5)

**What to build:** The star: an instanced octahedral crystal for about 850 tools. Its size comes from authority, as now. It sits at its layout position plus the deterministic y-spread, and it carries every standing status:

- **implemented (L6.1):** full neon, with an ignite when the status changes.
- **raised (L6.2):** the lift of an implemented star, plus a laser light pillar from the plane. The lift adds to the spread.
- **catalogued (L6.3):** an unlit crystal with no glow.
- **faint (L6.4):** how catalogued is drawn under Dim. Under Hide the star is removed, except the focused one.
- **retired (L6.5):** a cracked, desaturated crystal with a dim red diagonal strike.

Hover and click on a star work as today.

**Blocked by:** 02, 03, 04

**Status:** resolved

- [x] L5.1 and L6.1 to L6.5 each have a factory or shader state, an asset prototype stepping through every status, captures and passing contract checks
- [x] The statuses can be told apart by form alone (a capture with colour removed)
- [x] Stars stay inside their spread bound, arc and band; positions are the same across two loads
- [x] An implemented star stands on a light pillar at its raised height
- [x] Catalogued Dim draws faint stars, and Hide removes them except the focused one
- [x] About 850 stars draw in one instanced call, plus one each for the pillars and the strikes
- [x] All are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `d5b7dcd`).**

### What was built

**L5.1 `l5-tool-star`:**
- One InstancedMesh holds all 850 stars as octahedral crystals. Their laser edges come from barycentrics in the same shader, so the edges cost no extra call.
- Two more InstancedMeshes draw the raised pillars (anchored at the star, down to y = 0) and the retired strikes.
- That makes 3 draw calls in all.
- Each star sits at its layout place plus the y-spread, plus the raised lift.
- The stars spin slowly, which stops under reduced motion. They ignite on the reveal and whenever a star becomes implemented.

**Size rule:** stars are sized by status, as in the original prototype; authority sets only the radius on the disc. An `authorityGain` prop (default 0) lets the owner try sizing by authority.

**The status rule** lives in `src/assets/l5-tool-star/form.ts` and is Node-tested:

| Status | Size | Edges | Other |
|---|---|---|---|
| implemented | 1 | 1 | |
| raised | 1 | 1 | lift plus pillar |
| catalogued | 0.56 | 0.2, no glow | |
| faint | 0.45 | 0.2 | opacity 0.4; fades out under Hide, except the focused star |
| retired | 0.75 | 0.35 | split facets, desaturated, strike |

**L6.1 to L6.5:** each has a `meta.ts` and a page that reuses the star factory on a demo constellation of 10 mock stars. In the meta prototype, L5.1 draws the stars, L6.2 the pillars and L6.5 the strikes. L6.1, L6.3 and L6.4 are `sharedWith: 'L5.1'`.

### Commands

Run from the prototype folder:
- Open an asset: `npm run build:asset <id>`, then open `dist/<id>.html`. The ids are `l5-tool-star` and `l6-implemented|raised|catalogued|faint|retired`.
- Check it: `npm run check <id>`.
- Meta check: `node scripts/check-meta-10.mjs`, 18 checks. It covers:
  - 850 stars in one instanced call;
  - positions inside the spread bound, arc and band, identical across two loads;
  - all 39 implemented stars standing on pillars;
  - only the 2 retired stars struck;
  - Dim shows the 809 catalogued stars faint, and Hide leaves only the focused one;
  - hover and click behave as today.
- Greyscale "form alone" captures: `node scripts/capture-form-10.mjs` writes them to `captures/form-alone/`.

### Shared-file edits

- Registry lines.
- The L5 and L6 lines in `COMPOSITION`.
- A hook member, `formOf(code, id)`, merged alongside ticket 09's `lit`.
- `compose.test.ts` line 42 now uses L6.6 as its example of an asset that is not yet built. Whoever builds L6.6 must change it again.

### Open problem

On the asset preview page, the high tier blooms the whole scene. Under the light theme this washes out faint lines, as seen in the L3.2 and L3.3 light captures. The spec puts bloom only on the neon layer (L9.1), and that is ticket 17's work. Recapture the light-theme shots once ticket 17 lands.

### Waiting on the owner

L5.1 and L6.1 to L6.5 are `in review` at v1. Captures are in `captures/l5-tool-star/`, `captures/l6-*/` and `captures/form-alone/`.

**2026-12-04, orchestrator, after code review (`10f40b6`).** The L5.1 shader also draws the looks of L6.1, L6.3, L6.4 and L6.5. Its composition entry now `carries` those four codes. The real star is drawn only once L5.1 and all four of them are approved. Until then it stays a stand-in, so approving L5.1 alone ships no unapproved look.
