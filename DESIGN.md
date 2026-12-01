---
name: Agentic OS tool framework map
description: The Obsidian Obelisk, the look the 3D framework map is being rebuilt to. Written on 2026-11-28.
colors:
  accent: "#4DF0B4"
  count: "#F5C842"
  mark-committed: "rgba(0, 238, 27, 0.9)"
  mark-planned: "rgba(51, 202, 255, 0.9)"
  mark-optional: "#A49BC4"
  mark-guarded: "rgba(255, 83, 124, 1)"
  stage: "#0D0D0E"
  plate-top: "#1A1B20"
  plate-top-lit: "#282A31"
  plate-side: "#101116"
  plate-side-lit: "#242630"
  cell-floor: "#16171B"
  rim: "#414550"
  rim-lit: "#777E8B"
  ink: "#E6E2DA"
  ink-strong: "#0B0B0C"
  muted: "#9C9890"
  rule: "#26262A"
  rule-solid: "#3C3C44"
  faded: "rgba(255, 255, 255, 0.12)"
typography:
  display:
    fontFamily: "Instrument Serif, serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: 1.05
  tier-title:
    fontFamily: "Instrument Serif, serif"
    fontSize: "26px"
    fontWeight: 400
  tier-numeral:
    fontFamily: "Marcellus, Instrument Serif, serif"
    fontSize: "13px"
    fontWeight: 400
    letterSpacing: "0.06em"
  title:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0.10em"
rounded:
  none: "0px"
spacing:
  rail-side: "20px"
  rail-gap: "22px"
  panel-inset: "32px"
  row-pad: "6px 8px"
components:
  search-field:
    backgroundColor: "{colors.stage}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "40px"
    padding: "0 10px 0 12px"
  segment:
    backgroundColor: "{colors.stage}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    height: "32px"
  segment-hover:
    backgroundColor: "{colors.plate-top}"
  segment-chosen:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-strong}"
  checkbox:
    backgroundColor: "{colors.stage}"
    rounded: "{rounded.none}"
    size: "16px"
  checkbox-checked:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-strong}"
  outline-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "6px 8px"
  outline-row-selected:
    backgroundColor: "{colors.plate-top}"
    textColor: "{colors.accent}"
  pill-decided:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-strong}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 8px"
  pill-proposed:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 8px"
  legend-tag:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-strong}"
    typography: "{typography.label}"
    padding: "8px 10px"
  hover-label:
    backgroundColor: "{colors.stage}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "8px 10px"
  key-cap:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "1px 6px"
---

<!-- DIRECTION: this file states the look the map is moving to. It is not yet built. The look as built on 2026-11-28 is kept in .scratch/framework-map/redesign/DESIGN-as-built-2026-11-28.md. -->

# Design System: Agentic OS tool framework map

## Overview

**Creative North Star: "The Obsidian Obelisk"**

The map is one body of polished volcanic glass, cut into eight horizontal plates. Each plate has a dark top face, a side face under it and a chamfer between the two that catches the light. The cells are cut into the same stone. A tinted crystal cube stands at each tool's fixed place and shows its decision class. Each tier's title stands in the scene at the left end of its plate, as it does today.

One broad, cool-neutral light falls from the upper left. It gives the plates their depth: a dark mass, a side face that can be read, and a bright length of rim. A soft reflection band crosses several plates as if they shared one light. Colour still belongs to meaning alone, and the panels round the canvas stay quiet and flat.

This is the one direction. It replaces "The Wireframe Stack", the flat look the map has today.

**Key Characteristics:**

- One object in eight sections: shared left edge, parallel cuts, one light.
- Depth comes from finish: mass, side face and rim. Glow comes last and stays small.
- Geometry is fixed. Every plate, cell and mark keeps the place the layout gives it.
- Form and colour together carry every signal; neither stands alone.
- Material lives in the scene. Controls and text are crisp and flat.
- Square corners everywhere. A chamfer is a flat cut and never a rounded corner.

### What stays from the built look

| Stays | Changes |
|---|---|
| The layout: plate lengths, tier gaps, cell footprints and every mark's place | The plate's 1px white edge and its outline 7px below, replaced by a top face, side faces and a chamfer |
| The four decision-class forms and their four colours | The cell's 1px white outline, replaced by a recess with an inner bevel |
| Signal Mint for hover, selection, trace and focus; Tally Yellow for counts | Flat squares for marks, replaced by crystal cubes at the tier and cluster distances |
| The tier titles, standing in the scene at the left end of each plate | The rule against lighting, gradients and glow in the scene |
| The rail, search, lens switch, filters, outline, legend, detail card and hover label | The page background, from `#0B0B0C` to `#0D0D0E` |
| The three typefaces, the text floor and the four page layouts | |
| Square corners, the motion durations, and stillness at rest | |

## Colors

A near-black stage, three cool charcoals for the stone, one grey for its rim, and six colours that each mean one thing.

Each token below has a role in the map section of `references/style-guide.md`. The proposed values of those roles, with their contrast rows, are in `.scratch/framework-map/redesign/obsidian-map-tables.md`.

### Primary

- **Signal Mint** (`accent`): hover, selection, need trace, best fit, home cell and keyboard focus. Unchanged.

### Secondary

- **Tally Yellow** (`count`): tier codes and counts. Unchanged.

### Tertiary

The four decision-class colours. Their values and forms are as built; the crystal finish is added round them.

| Token | Style-guide role | Top face of the mark |
|---|---|---|
| `mark-committed` | `class-committed` | Solid green square |
| `mark-planned` | `class-planned` | 2px solid cyan outline round a dark centre |
| `mark-optional` | `class-optional` | 1px solid lavender outline round a dark centre |
| `mark-guarded` | `class-guarded` | Pink dashed corners with the middle of each edge open |

### Neutral

| Token | Value | Style-guide role | Use |
|---|---|---|---|
| `stage` | `#0D0D0E` | `paper` | Page, rail, legend and hover label background, and the space between plates |
| `plate-top` | `#1A1B20` | `paper-2` | The top face of a plate. Also a row or control under the pointer, and a selected row |
| `plate-top-lit` | `#282A31` | `top-lit` | The top face inside the reflection band. The lightest it may get |
| `plate-side` | `#101116` | `paper-3` | A side face with no light on it |
| `plate-side-lit` | `#242630` | `side-lit` | A side face with light on it. The lightest it may get |
| `cell-floor` | `#16171B` | `cell-floor` | The floor of a cell |
| `rim` | `#414550` | `rim` | The chamfer of a plate and the inner bevel of a cell |
| `rim-lit` | `#777E8B` | `rim-lit` | A length of rim that catches the light. The lightest it may get |
| `ink` | `#E6E2DA` | `ink` | Primary text and tier titles. Unchanged |
| `ink-strong` | `#0B0B0C` | `ink-strong` | Text on an `ink` or `accent` fill. Unchanged |
| `muted` | `#9C9890` | `muted` | Secondary text. Unchanged |
| `rule` | `#26262A` | `rule` | Hairlines in the panels. Unchanged |
| `rule-solid` | `#3C3C44` | `rule-solid` | Borders of controls. Unchanged |
| `faded` | White at 12% | `edge @ 0.12` | A mark outside the lens or filter. Unchanged |

### Named Rules

**The Information First Rule.** Reflection and glow never outrank the data. A reviewer checks four things on a capture:

1. With reflection and glow switched off, each plate's thickness, each tier gap, each cell's boundary and each mark's form can still be read.
2. No surface is lighter than its `-lit` token: `plate-top-lit`, `plate-side-lit` or `rim-lit`.
3. Glow is at most 2 CSS pixels wide at the stack distance. It never crosses a tier gap, joins two marks or lightens the stage.
4. No reflection or glow falls on text, on a panel or on a control.

**The Lit Surface Rule.** A mark, ring or line that can stand in the reflection band holds its contrast on the lit surface too: 3:1 on `plate-top-lit` for a meaningful cue and 4.5:1 for text.

**The Two Signals Rule.** No state is shown by colour alone. Decision class has a form as well as a colour. Hover adds a ring, a cell outline and a label. Selection also shows in the detail card and the outline.

**The Fade Rule.** A mark outside the lens or filter keeps its form and place and turns to `faded`. Its crystal highlights fade with it, so a highlight never suggests an active tool. It measures 1.42:1 on a cell floor, on purpose: it only has to hold its place.

**The Quiet Material Rule.** Decision colours stay out of the stone. Plates and cells are neutral. A crystal's highlight takes a little of its own mark's hue and nothing else does.

Known and accepted: Signal Mint sits close to committed green (1.32:1) and planned cyan (1.56:1).

## Typography

**Display Font:** Instrument Serif (with serif)
**Body Font:** Geist (with system-ui, sans-serif)
**Label/Mono Font:** Geist Mono (with ui-monospace, monospace)
**Inscription Font:** Marcellus (with Instrument Serif, serif), on the page with the obelisk only

**Character:** A narrow serif names the map and its tiers. Everything read while working is plain sans. Everything counted or tagged is tracked uppercase mono. The page with the obelisk numbers its tiers in Roman numerals, and sets them and its tier titles in a Roman inscription face. Every face is bundled in the file, and no font is fetched.

| What | Typeface |
|---|---|
| Tier titles in the scene, and the map's title | Instrument Serif |
| Controls: search, lens switch, filters, outline, detail card | Geist |
| Tier codes, counts and tags | Geist Mono |
| On the page with the obelisk: Roman tier numerals (cut in the stone, in the breadcrumb and in the outline) and tier titles in the scene | Marcellus |

### Hierarchy

- **Display** (400, 32px, 1.05): the map's title at the head of the rail.
- **Tier title** (400, 26px): a tier's full title, standing in the scene at the left end of its plate. Unchanged.
- **Tier numeral** (Marcellus, 400, 13px, tracked 0.06em): a tier's Roman numeral in the breadcrumb and the outline of the page with the obelisk. That page's tier titles in the scene are Marcellus too, at the tier title's size or smaller where the plates stand close. Counts stay in Geist Mono there: in Marcellus a figure 1 cannot be told from a numeral I.
- **Title** (600, 20px): the name at the head of the detail card and of the list of keys.
- **Body** (400, 13px, 20px line): controls and rows. 600 marks a row that is opened, selected or current. Cluster names are 13px at 600; tool names are 12px at 500.
- **Label** (Geist Mono, 400, 11px, tracked 0.10em, uppercase): tier codes, counts, rail headings and tags.

### Named Rules

**The Text Floor Rule.** No name is drawn below 12px on screen and no count or tag below 11px. Nothing is made to fit by drawing it smaller. One exception stays: the tier tag over a plate under the bar is 10px.

**The Label Place Rule.** A tier title lies in the scene along its plate, as built, and is not moved into a list on the screen. Cluster and tool names face the camera and keep their size at every angle.

## Layout

The canvas fills the window and the interface is laid over it. The four page layouts stay: full, compact, narrow and upright.

- **The scene keeps its layout.** The stack, the tier titles beside the plates and the camera fit are as built, in all four page layouts.
- The rail, the legend and the detail card keep their places and sizes.
- Controls are at least 24 by 24px with a mouse and 44 by 44px where touch is the main pointer.

## Elevation & Depth

Depth is in the scene and nowhere else. The panels stay flat: no shadow, no glow, no gradient.

- **One light.** A broad, cool-neutral light from the upper left, at the camera's angle at rest. Its values are in the scene spec, `framework-map/src/scene-spec.json`.
- **Three values on a plate.** The top face, the near side face and the chamfer each have their own value, so a plate reads as a solid with the light off its rim.
- **One reflection band.** A soft band crosses several plates in line and continues across the gaps as one field. It moves when the camera orbits and settles when the camera does.
- **Volume goes down.** A plate's thickness is under its top face, which stays the reference for cells, marks and picking. First trial: 0.18 to 0.30 of a mark's pitch.
- **Glow is last.** A neutral spill on a few lit lengths of rim, inside the Information First Rule. The quietest edge treatment that still shows thickness with glow off is the one kept.
- **Still at rest.** Nothing shimmers or drifts while the user is not interacting. With reduced motion on, every duration is zero.

The two flat `box-shadow` lines in the panels stay: the 2px Signal Mint bar on a selected row and the 2px Bone ring on a chosen role or phase step.

## Shapes

Every corner is square: plates, cells, cubes, rings, controls, key caps, labels, and the legend. A chamfer is one flat cut along an edge. It rounds no corner and takes no room from a cell.

Every cube has the same size and the same turn.

Line widths are in screen pixels and do not grow as the camera moves closer. 2px means weight: a planned mark's outline, a selected cell, a best-fit ring, the focus outline.

## Components

### Plates

A plate keeps its outline, its length and its place. Its top face is `plate-top`, lifting toward `plate-top-lit` in the reflection band. Its side faces are `plate-side`, lifting toward `plate-side-lit` where the light falls. A `rim` chamfer runs between them and reaches `rim-lit` on the lengths that catch the light. Its corners stay exact. No white line is drawn round it.

### Cells

A cell is cut into the top face, inside its existing boundary and padding. Its floor is `cell-floor`. Its lip is a thin, square inner bevel in `rim`, and the plate's reflection carries through it more weakly. The stone between two cells is unbroken. A selected or hovered cell takes its Signal Mint outline as today, so it never reads as polish.

### Marks

One crystal cube for each tool, centred on the mark's place, all the same size and turn. The top face is the mark's form in its decision-class colour (see Colors). An outlined step may have a very dark tinted centre that still reads as open at the stack distance.

- **At the stack distance** the mark is drawn as its flat form wherever facets would merge.
- **At the tier and cluster distances** the side faces and bevel show: a dense core and one bright facet for committed, a dark core with a polished rim for planned, a smoked core with a narrow bevel for optional, and small corner facets for guarded.
- **A guarded mark's gaps stay open** through shading and orbit.
- Hover, selection, trace, best fit and fade behave as built.

### Tier titles

A tier's title, code and count stand in the scene at the left end of its plate, as built. Nothing about them changes in this work.

### Tier obelisk (later)

A later piece of work replaces the tier titles with one 3D obelisk. It is not designed yet and is no part of the present work, which is the plates, cells and marks.

An earlier draft of this file put a list of eight rows beside the stack, each row with a small obelisk, and a tier picker on the phone. Both are dropped: they took the titles out of the scene and moved the stack.

### Panels and controls

The search box, lens switch, checkbox, outline rows, detail card, legend, hover label and key cap keep their built form. Their background takes `stage`, and a row or control under the pointer takes `plate-top`. The legend's squares keep the flat form of each mark, so it still teaches what the cubes show from above.

### Motion

Camera flight 700ms, lens and filter fade 250ms, panel 200ms, phase step 300ms, all easing out. Panels open by opacity; nothing slides. The reflection moves only while the camera does.

## Do's and Don'ts

### Do:

- **Do** keep every plate, cell and mark where the layout puts it. Compare against `.scratch/framework-map/design-loop/baseline/baseline.json`.
- **Do** make thickness readable from mass, side face and rim before adding any glow.
- **Do** check every capture with reflection and glow switched off.
- **Do** measure marks and text on the lit surface as well as the dark one.
- **Do** give every state a second signal besides colour.
- **Do** keep every corner square and every chamfer flat.
- **Do** keep the panels flat and the text crisp.
- **Do** keep the map still when the user is not interacting.

### Don't:

- **Don't** taper the stack or join the plates across their gaps. It is an obelisk by its finish, and its outline is the data's.
- **Don't** draw a white line round a plate or a cell.
- **Don't** let a glow close a tier gap, join two marks or lighten the stage.
- **Don't** put a decision colour into the stone.
- **Don't** let a highlight stay on a faded mark.
- **Don't** light, blur or shade a panel, a label or a control.
- **Don't** shrink text to make it fit.
- **Don't** move the tier titles into a list on the screen, or move the stack to make room for one.
- **Don't** make it look like a typical graph-visualisation demo.
