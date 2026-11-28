---
name: Agentic OS tool framework map
description: The look of the 3D framework map as built on 2026-11-28, recorded before its redesign.
colors:
  accent: "#4DF0B4"
  count: "#F5C842"
  class-committed: "rgba(0, 238, 27, 0.9)"
  class-planned: "rgba(51, 202, 255, 0.9)"
  class-optional: "#A49BC4"
  class-guarded: "rgba(255, 83, 124, 1)"
  paper: "#0B0B0C"
  paper-2: "#202024"
  paper-3: "#0E0E10"
  ink: "#E6E2DA"
  ink-strong: "#0B0B0C"
  muted: "#9C9890"
  rule: "#26262A"
  rule-solid: "#3C3C44"
  edge: "#FFFFFF"
typography:
  display:
    fontFamily: "Instrument Serif, serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: 1.05
  headline:
    fontFamily: "Instrument Serif, serif"
    fontSize: "26px"
    fontWeight: 400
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
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "40px"
    padding: "0 10px 0 12px"
  segment:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    height: "32px"
  segment-hover:
    backgroundColor: "{colors.paper-2}"
  segment-chosen:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-strong}"
  checkbox:
    backgroundColor: "{colors.paper}"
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
    backgroundColor: "{colors.paper-2}"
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
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "8px 10px"
  key-cap:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "1px 6px"
---

<!-- SNAPSHOT: the map's look on 2026-11-28, build fa1ae4e+. Kept as a reference before the redesign. It describes what is built and does not bind the redesign. The approved direction for the redesign is "The Obsidian Obelisk", in obsidian-obelisk-prototype-blueprint.md. -->

# Design System: Agentic OS tool framework map

## Overview

**Creative North Star: "The Wireframe Stack"**

Eight tiers stand as flat plates in an oblique stack on a near-black page. Each plate is a dark rectangle with a 1px white edge, and each cluster is a white-lined cell on it. Tools are small squares in fixed positions. Nothing is lit or shaded: a plate gets its thickness from a second outline drawn 7px below its face, and that is all the depth there is.

Colour belongs to meaning. Four decision-class colours mark the tools, one yellow carries counts, and one mint accent shows hover, selection and trace. White appears on the plate and cell lines and nowhere else. The panels around the canvas are quiet: square controls, hairline rules, a serif title over sans and mono text.

The map is still at rest. Nothing moves unless the user moves it, and reduced motion sets every duration to zero.

The values here are copied from `references/style-guide.md` (section "Map") and `framework-map/src/tokens.ts`. Those two stay the working source; a test fails when they disagree.

**Key Characteristics:**

- Flat finish: no shadows, glow, gradients, blur or vignette.
- Square corners everywhere, on the canvas and in the panels.
- White lines on near-black, with colour reserved for state and class.
- Form and colour together carry every signal; neither stands alone.
- Fixed layout: a lens or a filter re-colours marks and moves nothing.

## Colors

A near-black page with warm off-white text, pure white structure lines, and six colours that each mean one thing.

### Primary

- **Signal Mint** (`accent`): hover, selection, need trace, best fit, home cell and keyboard focus. At rest it marks only the selection and the focus. During a need trace or a phase scrub it fills every traced mark.

### Secondary

- **Tally Yellow** (`count`): the count line beside each plate, a tier's code in the outline, and the tool count beside the lens switch. Nothing else.

### Tertiary

The four decision-class colours. Each pairs with a form, so the steps differ without colour.

- **Committed Green** (`class-committed`): solid fill, no outline. The only filled marks at rest.
- **Planned Cyan** (`class-planned`): no fill, 2px solid outline.
- **Optional Lavender** (`class-optional`): no fill, 1px solid outline.
- **Guarded Pink** (`class-guarded`): no fill, 1px dashed outline.

### Neutral

- **Page Black** (`paper`): page, rail, legend and hover label background.
- **Plate Charcoal** (`paper-2`): the face of a plate. Also a row or control under the pointer, and a selected row.
- **Underside Black** (`paper-3`): the underside of a plate.
- **Bone** (`ink`): primary text, tier names, and the fill of a chosen segment or checkbox.
- **Ink on Fill** (`ink-strong`): text on a Bone or Signal Mint fill.
- **Ash** (`muted`): section headings, counts, tags, the build stamp, placeholders. The role `soft` holds the same value.
- **Hairline** (`rule`): the rail's edge, lines between sections, the legend's frame.
- **Control Line** (`rule-solid`): borders of the search box, the lens switch and key caps.
- **Edge White** (`edge`): the edge of every plate and the line of every cell.

### Named Rules

**The One White Rule.** Pure white is used for plate edges and cell lines only. Text is Bone, never white.

**The Two Signals Rule.** No state is shown by colour alone. Decision class has a form as well as a colour; hover adds a ring, a cell outline and a label; selection also shows in the detail card and the outline.

**The Fade Rule.** A mark outside the lens or filter keeps its form and place and turns to Edge White at 12%. It measures 1.45:1 on a plate, on purpose: it only has to hold its position. Every faded tool stays reachable through the outline and the search.

Known and accepted: Signal Mint sits close to Committed Green (1.32:1) and Planned Cyan (1.56:1).

## Typography

**Display Font:** Instrument Serif (with serif)
**Body Font:** Geist (with system-ui, sans-serif)
**Label/Mono Font:** Geist Mono (with ui-monospace, monospace)

**Character:** A narrow serif for the title and the tier names gives the map a composed, printed voice. Everything that is read while working is plain sans, and everything that is counted or tagged is tracked uppercase mono.

All three faces are bundled in the file. No font is fetched.

### Hierarchy

- **Display** (400, 32px, 1.05): the map's title at the head of the rail. 20px on one line where a part of the rail opens under the bar.
- **Headline** (400, 26px): tier names, standing in the scene at the left end of each plate.
- **Title** (600, 20px): the name at the head of the detail card and of the list of keys.
- **Body** (400, 13px, 20px line): outline rows, need rows, lens segments, filter values, detail card text. 600 marks a row that is opened, selected or current. Cluster names are 13px at 600; tool names are 12px at 500.
- **Label** (Geist Mono, 400, 11px, tracked 0.10em, uppercase): counts, rail headings and tags. Detail card tags and headings are tracked 0.08em at 500 or 600.

### Named Rules

**The Text Floor Rule.** No name is drawn below 12px on screen and no count or tag below 11px. Nothing is made to fit by drawing it smaller: a name with no room is left out and a panel says it in its place. One exception: the tier tag over a plate under the bar is 10px.

**The Upright Label Rule.** Tier labels stand in the scene and turn with the stack. Cluster and tool names face the camera and keep their size at every angle.

## Layout

The canvas fills the window and the interface is laid over it. There are four page layouts, chosen by the size and shape of the window.

| Layout | Window | Rail | Detail card | Legend |
|---|---|---|---|---|
| Full | 1366px wide and more | Open, 240px | Right, 360px | Bottom left |
| Compact | 1024 to 1365px | A 56px column of icons | Right, 360px | Bottom left |
| Narrow | 480 to 1023px, wider than tall | A 52px bar of icons, with the breadcrumb in it | Right, 360px or half the window | On request |
| Upright | Under 1024px and at least as tall as wide; every window under 480px | The bar, with the breadcrumb in a 44px row under it | Bottom, 45% of the height | On request |

- The rail's parts stand 20px in from each side and 22px under one another. The title starts 28px from the top.
- The legend stands 32px in from the rail and from the foot of the window.
- Controls are at least 24 by 24px with a mouse and 44 by 44px where touch is the main pointer.
- A name too long for its row wraps to a second line and is not cut.
- What lies behind an open panel is dimmed with Page Black at 72%.

## Elevation & Depth

Flat. There are no shadows, no glow, no gradients, no blur and no vignette.

Depth comes from three things only: the oblique stacking of the plates, the underside outline drawn 7px below each plate's face (the same on screen at every camera distance), and the fading of the plates above a focused tier. No side of a plate is lit or shaded.

The CSS uses `box-shadow` in two places, both as flat inset lines and not as shadows: a 2px Signal Mint bar at the left of a selected row, and a 2px Bone ring on a chosen role or phase step.

Depth blur exists in the code for the light skin and is switched off in this one.

## Shapes

Every corner is square: plates, cells, marks, rings, controls, key caps, labels and the legend. A global rule sets `border-radius: 0`.

Lines are 1px by default. 2px means weight: a planned mark's outline, a selected cell, a best-fit ring, the focus outline. Line widths are in screen pixels and do not grow as the camera moves closer.

All marks are the same size. A ring stands 2px clear of its mark.

## Components

### Marks

The signature component. One square per tool, in one of four forms by decision class (see Colors). Under the pointer a mark fills Signal Mint and gains a 1px ring, and its cell takes a 1px Signal Mint outline. Selected or traced, it takes a solid Signal Mint fill and no longer shows its class; the detail card states it instead.

### Plates and cells

A plate is a Plate Charcoal rectangle with a 1px Edge White line, over an Underside Black copy drawn 7px lower. A cell is a 1px Edge White outline on the plate, sized by its tool count. A selected cluster's cell takes a 2px Signal Mint outline.

### Search box

40px high, 1px Control Line border, a 14px icon, 14px text, and the `/` key cap at the right until the field is used. Focus shows as the 2px Signal Mint outline around the whole field.

### Lens switch

A row of segments in a 1px Control Line frame, each 32px high with 13px text, divided by 1px lines. Hover turns a segment Plate Charcoal. The chosen segment is filled Bone with its name in Ink on Fill at 600. A choice inside a lens (a role, a phase step) is quieter: Plate Charcoal with a 2px Bone inset ring.

### Checkbox

A 16px square with a 1px border in Ash. Chosen, it fills Bone with a tick in Ink on Fill.

### Outline rows

13px text on a 20px line, padded 6px by 8px. A tier's code stands in a 20px column in Tally Yellow. An opened row's children stand in behind a 1px Control Line. The selected row stands on Plate Charcoal with a 2px Signal Mint bar at its left and its name in Signal Mint.

### Detail card

Docked at the right, 360px wide, present only while something is selected. A mono tag with a 16px kind icon, then the name at 20px and 600, then sections under mono headings with hairlines between them. Whose decision it is shows as a pill: filled Bone for a decided one, outlined for a proposal.

### Legend

A row in a 1px Hairline frame. Its tag, "Decision class", is Ink on Fill on Bone. Each step is 34px high with a 12px square in the form and colour of its mark and its name at 13px.

### Hover label

A Page Black box with a 1px Signal Mint border and three lines: where the mark stands (mono, uppercase, Signal Mint), the tool's name at 13px, and its step at 12px in Ash beside the step's square. A 20px Signal Mint leader runs toward the mark.

### Key cap

Mono 11px in Ash, in a 1px Control Line box.

### Motion

Camera flight 700ms, lens and filter fade 250ms, panel 200ms, phase step 300ms, all easing out. Panels open by opacity; nothing slides. With reduced motion on, every duration is zero.

## Do's and Don'ts

These describe the look as built. They are a reference for the redesign, not a constraint on it.

### Do:

- **Do** keep every corner square.
- **Do** give every state a second signal besides colour: a form, a ring, an outline, or a line of text.
- **Do** keep Edge White for plate and cell lines, and Tally Yellow for counts and tier codes.
- **Do** hold the text floor: 12px for names, 11px for counts and tags.
- **Do** show keyboard focus as a 2px Signal Mint outline with a 2px gap, on the panels and on the canvas.
- **Do** keep the map still when the user is not interacting.

### Don't:

- **Don't** add shadows, glow, gradients, blur or a vignette.
- **Don't** light or shade a side of a plate.
- **Don't** let a lens or a filter move a mark.
- **Don't** shrink text to make it fit.
- **Don't** make it look like a typical graph-visualisation demo.
