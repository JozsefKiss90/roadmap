# 21: Obsidian Obelisk direction in DESIGN.md

**What to build:** `DESIGN.md` states the Obsidian Obelisk as the one direction the map is moving to, so the later tickets and Impeccable's reviews judge against it. Today it describes only the look as built. This is stage 1 of `docs/agents/design-loop.md`, done with Impeccable's `shape`.

Sources: `obsidian-obelisk-prototype-blueprint.md` and `.scratch/framework-map/redesign/figma/prompt.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] `DESIGN.md` describes the target look of the plates, cells, marks and tier index, and says which parts of the built look stay
- [x] The new colours are named as tokens: the stage, the plate's top face and side face, and the four decision-step marks (committed, planned, optional, guarded)
- [x] The typefaces for tier titles, controls, and codes and counts are stated
- [x] The rule that reflection and glow stay subordinate to the information is written as a rule a reviewer can check
- [x] The new tokens pass `npm run contrast`: 4.5:1 for text, 3:1 for meaningful non-text cues
- [x] Impeccable's sidecar is regenerated from the new `DESIGN.md`, and its doctor reports no findings
- [x] No alternative direction is left open in the document

## Comments

### 2026-11-28: done, for a person to read the direction

**DESIGN.md** now states the Obsidian Obelisk as the one direction. It describes the plates, cells, marks, tier index and tier picker, and has a table of what stays from the built look and what changes. The look as built is kept in `.scratch/framework-map/redesign/DESIGN-as-built-2026-11-28.md`, because `DESIGN.md` was never committed.

**Tokens.** The frontmatter names `stage`, `plate-top`, `plate-side` and the four marks, `mark-committed`, `mark-planned`, `mark-optional` and `mark-guarded`. It also names the lit values of the stone, the cell floor, the rim, and the onyx and marble of the tier index. A table in the document maps each token to its role in the style guide.

**Typefaces.** Instrument Serif for tier titles, Geist for controls, Geist Mono for codes and counts.

**The rule a reviewer can check** is "The Information First Rule". It lists four checks on a capture: the map reads with reflection and glow off, no surface is lighter than its lit token, glow is at most 2 pixels and crosses no gap, and nothing falls on text or panels.

**Contrast.** `npm run contrast` reads the style guide's tables, and the style guide must agree with `framework-map/src/tokens.ts`. So the new values are checked in a copy of those tables, `.scratch/framework-map/redesign/obsidian-map-tables.md`:

```
npm run contrast -- ../.scratch/framework-map/redesign/obsidian-map-tables.md
```

It measures 88 rows with no findings. Marks, rings and text are measured on the dark surface and on the lightest lit one. The closest rows are a guarded mark on the lit top face at 4.63:1 against 3:1, and a tag on the lit top face at 4.99:1 against 4.5:1. The style guide itself is unchanged; ticket 23 moves these tables into it together with the tokens.

**Impeccable.** `.impeccable/design.json` is regenerated from the new `DESIGN.md`, with a tier index component added. `impeccable doctor` reports no findings.

**Choices made here that the sources did not fix.**

- The four mark colours keep their built values. The blueprint says to keep them, so "new colours" for the marks means new token names.
- `onyx` `#2B2623`, `onyx-lit` `#857A6F` and `marble` `#E8E4DC` are first values. The sources name the materials and give no colour.
- A tier title in the index is 20px Instrument Serif. The current tier has a marble plinth and a 2px bar at the row's left.
- `shape` in Impeccable ends by asking for confirmation of a brief. The blueprint was taken as the confirmed brief, so no interview was run.

**Also changed.** `PRODUCT.md` now says that `DESIGN.md` states the direction.

### 2026-11-28: the tier index is taken out

The user dropped the tier index and the tier picker (see the last comment of ticket 22). `DESIGN.md` now says the tier titles stay in the scene as built, and names one 3D obelisk in their place as later work. The tokens `onyx`, `onyx-lit` and `marble` are gone from it, from the map tables and from the sidecar. `npm run contrast` on the tables measures 85 rows with no findings, and `impeccable doctor` reports no drift. The first comment above describes the version before this change.
