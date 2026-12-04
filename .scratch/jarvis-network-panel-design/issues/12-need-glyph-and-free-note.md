# 12: Need glyph and free note (L5.2, L5.5)

**What to build:** The two other free-placed kinds:

- **L5.2 need-glyph:** a hollow, faceted ankh-loop ring that fills with a light core, with an animation, when an implemented tool serves it.
- **L5.5 free-note:** a small papyrus shard or scroll prism in the notes wedge, in the existing note rose, bobbing gently.

Both take the y-spread, and both support hover and click focus.

**Blocked by:** 02, 03, 04

**Status:** resolved

- [x] L5.2 and L5.5 each have an instanced factory, an asset prototype stepping through every state, captures and passing contract checks
- [x] Needs and free notes can be told apart from tools and from each other by silhouette alone
- [x] A need is filled exactly when an implemented tool serves it in the mock data
- [x] Both stay inside their spread bound and band; free notes stay in the notes wedge
- [x] Hover and click focus work in the meta prototype
- [x] Both are "in review" in the registry

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20`, worktree commits `aec84ba` and `2c0efdb`).**

### What was built

- **L5.2 `l5-need-glyph`:** one InstancedMesh, so 1 draw call. It is also the pick target.
  - The form is a faceted ankh: a hollow diamond-section loop over a crossbar and a tapering stem, with electric-blue neon edges.
  - When a need is served, a lens core grows from the loop's centre over 0.9 s, flashing as it completes, and drains again when it stops being served. Under reduced motion the change is instant.
  - The rule is `servedNeeds()` in `form.ts`: a need is served when a `serves` edge comes from an implemented tool. In the mock data 10 needs are filled and 23 hollow; on day 1 all are hollow.
- **L5.5 `l5-free-note`:** one InstancedMesh, so 1 draw call.
  - The form is a faceted papyrus scroll: a folded sheet between two hexagonal rollers, with rose neon edges.
  - It bobs gently, capped so it never leaves its spread bound. It rests under reduced motion.
- **Both:** they face the camera, and support hover and click focus. Each reports itself through `group.userData.probe()` and `formOf(id)`.
- **Silhouette test** (`src/assets/l5-need-glyph/silhouette.test.ts`):

  | Kind | Height ÷ width | Holes |
  |---|---|---|
  | Star | 1.30 | 0 |
  | Need | 1.60 | 1 |
  | Note | 0.46 | 0 |

  The face-on overlap between any two kinds is at most 0.53.

### Commands

Run from the prototype folder:
- Build and check an asset: `npm run build:asset l5-need-glyph|l5-free-note`, then `npm run check <id>`.
- Meta check: `node scripts/check-meta-12.mjs`, 17 checks:
  - filled exactly when served, against `mock.json`;
  - placement inside the spread bound, arc, band and notes wedge, including while bobbing;
  - two loads identical;
  - the reserved centre is empty;
  - hover and focus.
- Greyscale form-alone captures: `node scripts/capture-form-12.mjs` writes to `captures/form-alone-12/`.

### Shared-file edits

- `src/registry.ts`: the L5 lines.
- `src/meta/compose.ts`: the L5.2 and L5.5 lines.
- `src/meta/context.ts`: an optional `{ notes }` option places notes with `freeNotePositions`. Without it nothing changes.
- `src/meta/main.ts`: 4 lines for `#notes=demo`.
- `src/assets/l5-tool-star/factory.ts`: `crystalGeometry` is now exported, for the silhouette test.

### Waiting on the owner

L5.2 and L5.5 are `in review` at v1. Captures are in `captures/l5-need-glyph/`, `captures/l5-free-note/` and `captures/form-alone-12/`.

### For the owner to rule on

- **Demo notes:** the mock data has no free notes. 7 demo note ids always show on the asset page. The meta prototype shows them only with `#notes=demo`.
- **Dimming under isolate:** a need or note dims when `isolate` is anything other than its own id, its kind name or its code. Ticket 16 settles the scheme.
- **Facing the camera:** both kinds turn about y to face the camera, which the spec doesn't ask for.
- **Shimmers:** the served need's core breathes slowly, and the note's edges have a slow sheen. Both stop under reduced motion and on the low tier.
