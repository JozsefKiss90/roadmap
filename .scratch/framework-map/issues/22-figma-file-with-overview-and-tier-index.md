# 22: Figma file with the overview

**What to build:** A Figma file for the redesign's 2D layer, structured as `docs/agents/figma-blueprint.md` requires. It holds the desktop overview, the focused T6 tier and the phone overview, each in the layout the map has today. The plates, cells, marks and tier titles are a placeholder stage here; they are drawn in three.js (ticket 23).

The first version of this ticket asked for a tier index and a mobile tier picker. The user dropped both on 2026-11-28: see the last comment.

This is stage 2 of `docs/agents/design-loop.md`. Writes go through the official Figma MCP; load `/figma-use` first. Frame sizes are in `.scratch/framework-map/redesign/figma/prompt.md`.

**Blocked by:** 20, 21

**Status:** ready-for-agent

- [x] The file has a `_Blueprints` page and a `_Wireframes` page, and its file key is written under Comments
- [ ] `_Blueprints` has no tier index row, tier index or tier picker component
- [ ] `_Wireframes` has the desktop overview and the focused T6 tier at 1920×1080, with the plates where the baseline record puts them, each tier's title beside its plate in the stage, and the legend, the search and the detail panel placed
- [ ] `_Wireframes` has the phone overview at 390×844 in the upright layout as built, with no picker
- [x] Spacing, radius and fills are bound to variables in the `Wireframe` collection, with values from `DESIGN.md`
- [x] Every `3D_STAGE` frame names a camera preset that exists in the scene spec, and carries the spec's path
- [ ] The blueprint's "Before handing off" list passes on both pages
- [x] If the Figma plan allows only one variable mode per collection, that is written under Comments and the blueprint's line about mode swaps is corrected

## Comments

### 2026-11-28: done, for a person to judge the wireframes

**File.** "Agentic OS tool framework · Obsidian Obelisk wireframes", in the drafts of the `szintezis` team.

- File key: `25okwaOgQIw0kaU9Lq8zPM`
- URL: https://www.figma.com/design/25okwaOgQIw0kaU9Lq8zPM
- Pages: `_Blueprints` (`0:1`) and `_Wireframes` (`1:2`)
- Images of the four screens are in `.scratch/framework-map/redesign/figma/`, as `wireframe-*.png`.

**`_Blueprints`** holds ten components.

| Component | Node | What it is |
|---|---|---|
| `HUD_CARD/TierIndexRow` | `2:44` | A set of four variants, `State=Default`, `Hover`, `Focus` and `Active`. Text properties `code`, `title` and `count` |
| `HUD_CARD/TierIndex` | `3:2` | Eight row instances, T7 to T0, 440px wide |
| `HUD_CARD/TierPicker` | `3:160` | A set of two variants, `Open=False` and `Open=True`. Text property `current` |
| `3D_STAGE/Viewport` | `2:45` | The stage placeholder. Text property `camPreset` |
| `HUD_CARD/Rail` | `3:161` | Title, search, and outlined boxes for the lens, filters and outline |
| `HUD_CARD/Search` | `2:49` | The search box |
| `HUD_CARD/Legend` | `2:53` | The four decision classes and the faded state |
| `HUD_CARD/DetailCard` | `3:177` | The detail card, 360px wide |
| `HUD_CARD/Breadcrumb` | `2:71` | Text property `path` |
| `HUD_CARD/Bar` | `3:190` | The bar of the upright layout: five 44×44px buttons |

**`_Wireframes`** holds four screens, each with an `ANNOTATION` note above it.

| Screen | Node | Size | `camPreset` |
|---|---|---|---|
| `3D_STAGE/DesktopOverview` | `4:133` | 1920×1080 | `stack` |
| `3D_STAGE/FocusedTierT6` | `4:273` | 1920×1080 | `tier` |
| `3D_STAGE/MobilePickerClosed` | `4:421` | 390×844 | `stack` |
| `3D_STAGE/MobilePickerOpen` | `4:453` | 390×844 | `stack` |

**Variables.** The `Wireframe` collection has 35 variables in one mode, `Obsidian`: 23 colours, 11 spacings and `radius/none`. The colours are the `DESIGN.md` tokens with the same names. An audit script read every node on both pages (264 and 432 nodes) and found no fill, stroke, effect colour, padding, gap or corner radius without a variable.

**One mode only.** The plan is Starter. `addMode` on the collection fails with "Limited to 1 modes only". `docs/agents/figma-blueprint.md` now says that a restyle changes the variables' values, and is a mode swap only on a plan that allows more modes.

**"Before handing off" list.** `get_metadata` was run on both pages, and the audit script checked the three rules on every node, the insides of instances included:

- Every frame, component and instance has a prefix. The variants inside a set are named by Figma as `State=Hover`; the set has the prefix.
- Every `3D_STAGE` node has a `camPreset` of `stack` or `tier`, both keys of `framework-map/src/scene-spec.json`, and `sceneSpec` holds that path.
- Every node that is not placed by auto layout sits directly inside a `3D_STAGE`, or is an `ANNOTATION`.

**Touch rows.** In the open picker each row is 372px wide and 45px or 58px high. The closed control is 374×44px.

**Counts** are tools for each tier in the graph generated on 2026-11-23: T7 35, T6 110, T5 94, T4 94, T3 175, T2 68, T1 125, T0 104.

**Where the blueprint needed more words.** `docs/agents/figma-blueprint.md` has three changes besides the line about modes:

- A plain frame cannot hold a component property. A screen is therefore a `3D_STAGE` frame that holds one instance of `3D_STAGE/Viewport`. The instance is the source of `camPreset` and `sceneSpec`, and the frame holds a copy of both.
- A variant inside a component set is the one node without a prefix. Instances are now named in the rule beside frames and components.
- The "Before handing off" list says the same two things.

**Choices made here that the sources did not fix.**

- The tier index is 440px wide at x=272, y=180, between the rail and the stack. A long title wraps to a second line.
- In the focused T6 screen the placeholder plates are the baseline capture moved 330px to the right, so they clear the index. The camera fit that gives this room is ticket 24's.
- On the phone the picker takes the place the breadcrumb has today, under the bar at y=52. Ticket 25 decides whether the breadcrumb goes.
- Keyboard focus on a row is drawn as two rings: 2px of `stage`, then 2px of `accent`.
- Rows of the index are 4px apart, and 12px (`index-row-gap`) separates the parts inside a row.
- The rail and the detail card show outlined boxes for the parts that keep their built form.

**Not done, because the ticket does not ask for it.** The prototype links, the four-step material study and the review page that `figma/prompt.md` lists.

### 2026-11-28: review

A standards review and a spec review ran on this ticket. The blueprint's rules on stages and prefixes contradicted the passages added here, and they are now rewritten to agree. These points are left for a person:

- **Spacing values.** The 23 colours are `DESIGN.md` values. Of the 11 spacings, seven are: 6, 8, 10, 12, 20, 22 and 32. Four are not in `DESIGN.md`: `none` 0, `hairline` 2, `tight` 4, and `card-inset` 24, which is the detail card's inset as built. Either add them to `DESIGN.md` or change the frames.
- **Typeface in the picker.** The picker reuses the index row, so its tier titles are Instrument Serif. `DESIGN.md` lists the picker under Geist, and `figma/prompt.md` says "the same eight rows". The two sources disagree.
- **Legend.** It stands at y=1012 as built, 30px from the foot, where `panel-inset` is 32px.
- **Key cap.** Its padding is 0 and 6px; `DESIGN.md` says 1px and 6px.
- **What the reviewer could not confirm.** The variable bindings and the `sceneSpec` plugin data are not shown by the read tools, and the Starter plan's limit on MCP calls was reached during the review. The audit script reported under the first comment is the evidence for both.

### 2026-11-28: the tier index is dropped, and the file is not yet corrected

The user read the wireframes and rejected two things:

- **The tier index.** The file takes the tier titles out of the scene and stacks them as a flat list of eight rows, each with its own small obelisk. What the user wants in the end is one 3D obelisk in place of the tier titles, and that is later work. For now only the plates matter.
- **The moved layout.** The titles no longer stand beside the plates they name, and in the focused T6 screen the plates are moved 330px to make room for the list. The layout the map has today is to be kept.

**Changed in the repo.** `DESIGN.md` no longer has a tier index, a tier picker or the `onyx`, `onyx-lit` and `marble` tokens. It says the tier titles stay in the scene as built and names the single obelisk as later work. The map tables, the Impeccable sidecar and `PRODUCT.md` follow. Tickets 24, 25 and 26 are changed to match. The four `wireframe-*.png` images of the rejected screens are deleted.

**Not changed: the Figma file.** The Starter plan's limit on Figma MCP calls is still reached, so nothing could be written. The file still shows the rejected design. When calls are allowed again:

1. On `_Wireframes`, delete `HUD_SLOT/TierIndex` from both desktop screens and `HUD_SLOT/TierPicker` from the phone screens.
2. Move the plates of `3D_STAGE/FocusedTierT6` (`4:273`) back 330px, to where the `one-tier-T6` capture in the baseline record has them.
3. Add each tier's title, code and count to the stage of both desktop screens, lying along the left end of its plate as in `baseline-stack-at-rest-1920x1080.png`. They are stage placeholders, bound to `color/ink` and `color/count`.
4. Replace the two phone screens with one, `3D_STAGE/PhoneOverview`, with the bar, the breadcrumb and the plates as in `baseline-stack-at-rest-390x844.png`.
5. On `_Blueprints`, delete `HUD_CARD/TierIndexRow` (`2:44`), `HUD_CARD/TierIndex` (`3:2`) and `HUD_CARD/TierPicker` (`3:160`).
6. Delete the variables that only the index used (`color/onyx`, `color/onyx-lit`, `color/marble`, `space/index-row-gap`), and the text style `Wireframe/tier-title` if nothing else uses it.
7. Run the "Before handing off" list again and save new images of the screens.

The node tables and the "Choices made" list in the first comment describe the rejected version.
