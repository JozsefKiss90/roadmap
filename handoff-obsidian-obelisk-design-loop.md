# Handoff: run the design loop on the Obsidian Obelisk redesign

Written 2026-11-28. Repo `C:\Code\roadmap`, branch `trader_role`, last commit `5b03a65`.

## What the next session does

Take the Obsidian Obelisk redesign of the framework map through the design loop, starting at stage 1. This handoff will first be turned into tickets under `.scratch/framework-map/issues/` (next free number is 19), following `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md`.

## Read these first

| File | What it gives you |
|---|---|
| `docs/agents/design-loop.md` | The eight stages, the owner of each, the gates, the pass record format |
| `docs/agents/figma-blueprint.md` | How the Figma file must be structured, and the handoff checklist |
| `.scratch/framework-map/redesign/figma/prompt.md` | The plan: materials in build order, the four frames, the verification list |
| `obsidian-obelisk-prototype-blueprint.md` | The redesign direction the plan refers to |
| `PRODUCT.md`, `DESIGN.md` | Constraints, and the look as currently built |
| `docs/adr/` (0002, 0003 in particular) | Layout pinned at build time; one self-contained file under 5 MB |

Use `obsidian-obelisk` as the `feature` value in pass records. Pass records go in `.scratch/framework-map/design-loop/pass-<n>.json` (the feature slug of the folder is `framework-map`).

## State at handoff

- The loop is written down and has never been run. No pass record exists.
- No Figma file exists for the redesign. No file key is known.
- No scene spec file exists. The Figma blueprint requires one; its path is not chosen.
- `DESIGN.md` describes the look as built today. The Obsidian Obelisk direction is not yet in it; stage 1 writes it there.
- Nothing from this session is committed. Uncommitted: `CLAUDE.md` (modified), `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, `docs/agents/design-loop.md`, `obsidian-obelisk-prototype-blueprint.md`, `.scratch/framework-map/redesign/`. The user has not asked for a commit.

## Tools, as checked this session

| Tool | State |
|---|---|
| Playwright MCP (local, from `.mcp.json`) | Works, headless. Chromium's headless shell was missing earlier; the installed Edge browser was used instead |
| Official Figma MCP (`plugin:design:figma`) | Authenticated. Call `create_session` before any file tool; load `/figma-use` before `use_figma` |
| Framelink (`framelink-figma`) | Connects; token accepted. Not yet tried on a real file |
| Impeccable | Set up: `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` exist |
| UI UX Pro Max | `scripts/search.py` works. It reports a non-zero exit code when piped through `Select-Object -First`; the output is still valid |
| Three.js skills | Installed in `.claude/skills` |
| Hallmark | Installed, not run. The map is an existing design, so Impeccable owns it; Hallmark has no part here |
| React-Three-Fiber | Not used. The map is plain three.js, and `PRODUCT.md` fixes that stack. Do not introduce React |
| `claude.ai playwright-mcp` connector | Fails with HTTP 422. Ignore it; the local Playwright server covers the need |

The Figma token is in `.env` at the repo root, which is git-ignored. Do not read or print that file.

## Where the plan and the loop do not line up

Each of these needs a decision, a ticket, or both.

1. **The plan asks for more than the loop's stage 2 produces.** The plan wants a high-fidelity prototype, material studies, three plate-lighting variants, prototype links and 4K PNG exports. The Figma blueprint describes wireframes: a `3D_STAGE` placeholder with overlays, with materials and lighting held in the scene spec and built in three.js. My reading: the obsidian plates, inset cells and crystal cubes are stage 4 work in `framework-map/src`, judged from Playwright captures, and Figma carries the 2D layer (tier index, picker, legend, panel placement). The user has not confirmed this split.
2. **Reference inputs named in the plan are not in the repo.** The plan refers to "framework screenshots" and a "black-glass specimen". The redesign folder holds only `prompt.md`. Baseline captures can be made with Playwright from the current map; the specimen has to come from the user.
3. **Geometry is locked before styling.** The plan's first step is an unstyled frame aligned to the current map at the same viewport and camera pose (8 tiers, 55 cell footprints, fixed tool centers, one graph snapshot per before-and-after pair). In loop terms: capture the baseline at the plan's frame sizes before any change, and record the commit and graph snapshot in the pass record's `inputs`.
4. **Viewports.** The plan's frames are 1920×1080, 1600×1000 and 390×844. Stage 5 captures at those sizes.
5. **Views.** Existing named views in `framework-map/scripts/screenshot-states.mjs` cover the stack at rest and a single tier or cluster. Check whether a T6 tier view and a mobile view with the picker open exist; the tier index and picker are new UI, so new named views will likely be needed.
6. **Scene spec.** Stage 3's gate needs every `3D_STAGE` frame to resolve to a preset in the scene spec. The file has to be created and its path pinned before stage 2 can pass its checklist. The blueprint says it sits beside the scene code that consumes it, so somewhere under `framework-map/src`.
7. **Figma plan limits.** The account is a Full seat on a Starter plan. As I recall, Starter caps MCP read calls per month and allows one variable mode per collection; I did not verify either. If the mode limit holds, the blueprint's line "a restyle is then a mode swap" does not apply, and the three lighting variants cannot be modes.
8. **Contrast.** The plan sets 4.5:1 for text and 3:1 for meaningful non-text cues. `npm run contrast` in `framework-map/` already checks the token set; new obsidian and crystal colours must go through it.

## Suggested ticket slices

A starting point for whoever writes the tickets; each maps to loop stages.

1. Settle the Figma/three.js split (point 1 above) and write the Obsidian Obelisk direction into `DESIGN.md`. Stage 1.
2. Create the scene spec file and pin its path in `figma-blueprint.md`. Prerequisite for stages 2 and 3.
3. Capture the baseline: current map at the three viewports, named views, commit and graph snapshot recorded. Stage 5, before any change.
4. Create the Figma file with `_Blueprints` and `_Wireframes`; build the tier index (eight rows, four states) and the mobile tier picker. Stage 2.
5. Obsidian plates: top face, side face, chamfer, one light; three edge variants at identical geometry, carry forward the quietest that still shows thickness with glow off. Stages 4 to 7.
6. Inset cells. Stages 4 to 7.
7. Crystal cubes, with the four decision-step glyphs kept legible at overview scale. Stages 4 to 7.
8. Tier index and mobile picker in code, replacing the desktop tier-title column. Stages 3 to 7.
9. Sync Figma to the built map, then the full gate. Stage 8.

Slices 5 to 7 follow the plan's material order and each depends on the one before.

## Cautions

- Edit sources under `framework-map/`. The root `framework-map.html` is build output.
- `npm run screenshots` is heavy and was killed for low memory in an earlier session (see ticket 16). Run it once at the end of a ticket, and only when the user asks.
- Headless 3D rendering differs between runs. Compare by eye and by measured boxes; a pixel difference is not a finding.
- The loop stops after three passes and hands open findings to the user.
- A design must not depend on a person typing markdown (standing rule for Agentic OS work).
- Ticket 16 is still open with one unticked box, the full screenshots run. It is separate work; leave it alone unless asked.

## Suggested skills

- `impeccable`: `shape` for stage 1, `critique` then `audit` for stage 6.
- `figma-use` (from the Figma plugin): required before any `use_figma` call in stages 2 and 8.
- `threejs-materials`, `threejs-lighting`, `threejs-geometry`: plates, cells and cubes in stage 4.
- `threejs-shaders` and `threejs-postprocessing`: only if the chamfer highlight or glow cannot be done with standard materials.
- `threejs-performance`: the plan adds reflective materials; check frame rate and the 5 MB limit.
- `ui-ux-pro-max`: lookup only, for options.
- `tdd`: for the stage 4 changes, since the stage gate is `npm run typecheck` and `npm test`.
- `domain-modeling`: if the split in point 1 or the scene spec path becomes an ADR.
