# 19: Redesign baseline and references

**What to build:** The reference set every later redesign ticket compares against. The map as it stands today is captured before anything changes, and a black-glass specimen image is added to stand for the material the plan describes.

The plan is `.scratch/framework-map/redesign/figma/prompt.md`. The loop is `docs/agents/design-loop.md`; this ticket is its stage 5 run on the unchanged map.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] The current map is captured at 1920×1080, 1600×1000 and 390×844, with Playwright, after the page signals ready and motion has ended
- [x] The captures cover the stack at rest, the T6 tier, one compact cluster and one dense cluster, using named views from the screenshot states
- [x] Each capture's view name, viewport, commit and graph snapshot are written in a baseline record beside the images, under the feature's design-loop folder
- [x] The measured screen boxes of the eight plates and of the cells in the captured clusters are in the record, so later passes can check that geometry has not moved
- [x] A black-glass specimen image is in the redesign folder, showing a dark core, a polished edge and a readable side face, with a note saying how it was made
- [x] No source file of the map has changed

## Comments

### 2026-11-28: done, for a person to look at the specimen

**Baseline.** `.scratch/framework-map/design-loop/baseline/` holds 12 captures (four views at three viewports), the record `baseline.json` and the script `capture-baseline.mjs` that makes both. The run logged no console errors.

| View | Screenshot state | Fragment |
|---|---|---|
| `stack-at-rest` | `stack-at-rest` | none |
| `one-tier-T6` | `one-tier` | `tier=T6` |
| `compact-cluster-7A` | `bar-small-cluster` | `cluster=7A` |
| `dense-cluster-1A` | `one-cluster` | `cluster=1A` |

- The `one-tier` state names T3. The capture uses the same state with T6, the tier of the redesign's focused frame.
- The record gives each plate and each cell as the four corners of its top face and the box round them, in pixels of the window. It holds all 8 plates and all 57 cells for every capture, and the mark centres for the two cluster views.
- The boxes are read from a copy of the built file in which `window.frameworkMap` also holds the stage. The script deletes the copy after the run.
- The phone viewport is opened with a touch screen at two device pixels to one, as `npm run screenshots` opens it.

**Two facts the plan has wrong.**

- The graph holds 57 clusters and 805 tools. The plan in `redesign/figma/prompt.md` says 55 cell footprints.
- The built file's stamp reads `fa1ae4e+`. It was built before commit `5b03a65`, with the changes that commit holds. The script checks that the file draws as many tools as the graph has.

**Specimen.** `redesign/black-glass-specimen.png` is a three.js render, made by `redesign/render-specimen.mjs`. `redesign/black-glass-specimen.md` says how it was made and what not to read from it. It is a render and not a photograph, so a person should say whether it will do as the material reference.

**No source changed.** `git status` shows nothing under `framework-map/` or `tool-discovery/`, and `framework-map.html` is as committed.
