# Obsidian Obelisk: proposed map tables

These are the dark-skin tables of `references/style-guide.md`, section "Map", with the Obsidian Obelisk values in them. `DESIGN.md` states the direction they serve.

They are a proposal. The style guide and `framework-map/src/tokens.ts` keep the built values until the ticket that builds the plates changes both together, because a test fails when the two disagree.

Check the tables from `framework-map/`:

```
npm run contrast -- ../.scratch/framework-map/redesign/obsidian-map-tables.md
```

The check needs both skins, so the three light-skin tables are here too. They are copied from the style guide. The only change is in Map tokens, where the three new tokens say "None" for the light skin.

### Semantic roles

| Role | Purpose | Default (light) | Default (dark) |
|---|---|---|---|
| `paper` | Page background, default node fill | `#f6f1e7` (ivory) | `#14213d` (deep navy) |
| `paper-2` | Diagram container bg, secondary fill | `#ece6d8` | `#1d2c4f` |
| `ink` | Primary text, primary stroke | `#14213d` (deep navy) | `#f6f1e7` (ivory) |
| `ink-strong` | High-contrast text on accent fills | `#ffffff` | `#0b1226` |
| `muted` | Secondary text, default arrow stroke | `#46557a` (slate-navy) | `#b8c0d4` (mist) |
| `soft` | Sublabels, boundary labels | `#55638a` | `#94a1bd` |
| `rule` | Hairline borders | `rgba(20,33,61,0.12)` | `rgba(246,241,231,0.12)` |
| `rule-solid` | Stronger borders, baselines | `#c4bfb1` (stone) | `rgba(196,191,177,0.25)` |
| `accent` | Focal / 1–2 max per diagram | `#1f4fd8` (cobalt) | `#7fa3ff` |
| `accent-tint` | Fill for accent-bordered boxes | `rgba(31,79,216,0.08)` | `rgba(127,163,255,0.10)` |
| `link` | HTTP/API calls, external arrows | `#0d6b6b` (deep teal) | `#5fc4be` |

### Map roles, dark skin

Three roles have new values: `paper`, `paper-2` and `paper-3`. Five are new: `top-lit`, `side-lit`, `cell-floor`, `rim` and `rim-lit`. The rest are as built.

| Role | Dark skin | Use on the map |
|---|---|---|
| `paper` | `#0D0D0E` | The stage: page background, rail background, hover label background |
| `paper-2` | `#1A1B20` | The top face of a plate. Also a row or a control under the pointer, and a selected row |
| `paper-3` | `#101116` | The side face of a plate, where no light falls on it |
| `top-lit` | `#282A31` | The top face of a plate where the reflection band crosses it: the lightest it gets |
| `side-lit` | `#242630` | The side face of a plate where light falls on it: the lightest it gets |
| `cell-floor` | `#16171B` | The floor of a cell, cut into the top face |
| `rim` | `#414550` | The chamfer round a plate and the inner bevel of a cell |
| `rim-lit` | `#777E8B` | A length of rim that catches the light: the lightest it gets |
| `ink` | `#E6E2DA` | Primary text, tier names, the fill of the chosen segment of the lens switch |
| `ink-strong` | `#0B0B0C` | Text on an `ink` or an `accent` fill |
| `muted` | `#9C9890` | Secondary text: section headings, counts in the outline, the build stamp, the search placeholder |
| `soft` | `#9C9890` | The same value as `muted`. It stays a role so that the rules that name it resolve |
| `rule` | `#26262A` | The rail's edge, the lines between sections, the legend's frame, the lines between rows of the outline |
| `rule-solid` | `#3C3C44` | The borders of controls: the search box, the lens switch, a key cap, the line beside an opened row's children |
| `edge` | `#FFFFFF` | A faded mark, at 12%. No line is drawn in it any more |
| `accent` | `#4DF0B4` | Hover, selection, trace, best fit, home cell, keyboard focus |
| `count` | `#F5C842` | The count line beside each plate, a tier's code in the outline, and the count of all tools beside the lens switch |
| `class-committed` | `rgba(0, 238, 27, 0.9)` | Decision class: committed |
| `class-planned` | `rgba(51, 202, 255, 0.9)` | Decision class: planned |
| `class-optional` | `#A49BC4` | Decision class: optional |
| `class-guarded` | `rgba(255, 83, 124, 1)` | Decision class: guarded |

- **A surface that takes light has two values.** `paper-2`, `paper-3` and `rim` are the surface with no reflection on it. `top-lit`, `side-lit` and `rim-lit` are the lightest the reflection may make it. A mark or a line that can stand in the reflection is measured on both.
- **The decision-class colours are as built.** Committed, planned, optional and guarded keep their values and their forms.

### Map tokens

| Token | Light skin | Dark skin | Use |
|---|---|---|---|
| `map-plate-fill` | `paper-2` fill | `paper-2` fill, up to `top-lit` under the reflection band | The top face of a plate |
| `map-plate-side` | None | `paper-3` fill, up to `side-lit` where it is lit, as a volume under the top face | The side faces of a plate |
| `map-plate-edge` | `rule-solid` edge, 1px | `rim` chamfer, up to `rim-lit` where it catches the light | The chamfer between the top face of a plate and its sides |
| `map-cell-line` | `rule` hairline, 1px | `rim` inner bevel, 1px at the stack distance | The lip of a cell |
| `map-cell-floor` | None | `cell-floor` fill | The floor of a cell, which its marks stand on |
| `map-mark-committed` | Solid `ink` fill, no outline | Solid `class-committed` fill, no outline | Decision class: committed |
| `map-mark-planned` | `paper` fill, 2px `ink` outline | No fill, 2px `class-planned` outline | Decision class: planned |
| `map-mark-optional` | `paper` fill, 1px `soft` outline | No fill, 1px `class-optional` outline | Decision class: optional |
| `map-mark-guarded` | No fill, 1px dashed `muted` outline | No fill, 1px dashed `class-guarded` outline | Decision class: guarded |
| `map-hover-ring` | 1px `ink` ring, 2px clear of the mark | 1px `accent` ring, 2px clear of the mark, and an `accent` fill on the mark | The mark under the pointer |
| `map-hover-cell` | None | 1px `accent` outline, in place of the cell's own line | The cell of the mark under the pointer |
| `map-selected-fill` | Solid `accent` fill | Solid `accent` fill | A selected mark, or a mark in a need trace or phase scrub |
| `map-selected-cell` | 2px `accent` outline | 2px `accent` outline | The cell of a selected cluster |
| `map-bestfit-ring` | 2px `accent` ring, 2px clear of the mark | 2px `accent` ring, 2px clear of the mark | A best-fit tool in a need trace |
| `map-home-cell` | 2px `accent` outline | 2px `accent` outline | The home cell of a traced need |
| `map-trace-line` | 1px `accent` line | 1px `accent` line | The line from a home cell to a serving tool, or from an internal skill to its cluster |
| `map-trace-selected` | 2px `ink` ring, 2px clear of the mark | 2px `ink` ring, 2px clear of the mark | The selection while a need is traced or a phase is shown: a ring on the selected tool's mark, and the outline of a selected cluster's cell |
| `map-focus-outline` | 2px `accent` outline, with a 2px gap | 2px `accent` outline, with a 2px gap | Keyboard focus, in the panels and on the canvas |
| `map-faded` | `ink @ 0.12` | `edge @ 0.12` | A mark outside the active lens or filter |
| `map-text-name` | `ink` | `ink` | Tier, cluster and tool names |
| `map-text-count` | None | `count` | The count line beside each plate, a tier's code in the outline, and the count of the tools beside the lens switch |
| `map-text-selected` | `accent` | `accent` | The selected tool's name in the list above its cell, the selected row's name in the outline, and the traced need's name in the need list |
| `map-text-tag` | `muted` | `muted` | Counts and tags. Also a tool's name in the list above its cell, when the lens or the filters leave the tool out, and a tier's name when the lens leaves none of its tools in reach |
| `map-label-leader` | `soft` hairline, 1px | `muted` line, 1px, and from the hover label an `accent` line, 1px | The line from a cluster name down to its cell, and the bracket from a list of tool names to its cell. In the dark skin also the line from the hover label toward its mark |

### Map contrast rows

| Token | Colour | Sits on | Use | Minimum | Measured |
|---|---|---|---|---|---|
| `map-plate-fill` | `paper-2` | `paper` | decorative | none | 1.11:1 |
| `map-plate-edge` | `rule-solid` | `paper` | decorative | none | 1.63:1 |
| `map-cell-line` | `rule` | `paper-2` | decorative | none | 1.26:1 |
| `map-mark-committed` | `ink` | `paper-2` | non-text | 3:1 | 12.84:1 |
| `map-mark-planned` | `ink` | `paper-2` | non-text | 3:1 | 12.84:1 |
| `map-mark-planned` | `ink` | `paper` | non-text | 3:1 | 14.19:1 |
| `map-mark-optional` | `soft` | `paper-2` | non-text | 3:1 | 4.77:1 |
| `map-mark-optional` | `soft` | `paper` | non-text | 3:1 | 5.27:1 |
| `map-mark-guarded` | `muted` | `paper-2` | non-text | 3:1 | 5.94:1 |
| `map-hover-ring` | `ink` | `paper-2` | non-text | 3:1 | 12.84:1 |
| `map-selected-fill` | `accent` | `paper-2` | non-text | 3:1 | 5.33:1 |
| `map-selected-cell` | `accent` | `paper-2` | non-text | 3:1 | 5.33:1 |
| `map-bestfit-ring` | `accent` | `paper-2` | non-text | 3:1 | 5.33:1 |
| `map-home-cell` | `accent` | `paper-2` | non-text | 3:1 | 5.33:1 |
| `map-trace-line` | `accent` | `paper-2` | non-text | 3:1 | 5.33:1 |
| `map-trace-selected` | `ink` | `paper-2` | non-text | 3:1 | 12.84:1 |
| `map-trace-line` | `accent` | `paper` | non-text | 3:1 | 5.89:1 |
| `map-focus-outline` | `accent` | `paper-2` | non-text | 3:1 | 5.33:1 |
| `map-focus-outline` | `accent` | `paper` | non-text | 3:1 | 5.89:1 |
| `map-faded` | `ink @ 0.12` | `paper-2` | exception | none | 1.26:1 |
| `map-text-name` | `ink` | `paper` | text | 4.5:1 | 14.19:1 |
| `map-text-name` | `ink` | `paper-2` | text | 4.5:1 | 12.84:1 |
| `map-text-selected` | `accent` | `paper` | text | 4.5:1 | 5.89:1 |
| `map-text-selected` | `accent` | `paper-2` | text | 4.5:1 | 5.33:1 |
| `map-text-tag` | `muted` | `paper` | text | 4.5:1 | 6.57:1 |
| `map-text-tag` | `muted` | `paper-2` | text | 4.5:1 | 5.94:1 |
| `map-label-leader` | `soft` | `paper` | non-text | 3:1 | 5.27:1 |
| `map-label-leader` | `soft` | `paper-2` | non-text | 3:1 | 4.77:1 |

### Map contrast rows, dark skin

A mark stands on the floor of its cell, so marks are measured on `cell-floor`. They are measured on `top-lit` as well, the lightest surface the reflection can put behind them.

| Token | Colour | Sits on | Use | Minimum | Measured |
|---|---|---|---|---|---|
| `map-plate-fill` | `paper-2` | `paper` | decorative | none | 1.13:1 |
| `map-plate-fill` | `top-lit` | `paper` | decorative | none | 1.36:1 |
| `map-plate-side` | `paper-3` | `paper` | decorative | none | 1.03:1 |
| `map-plate-side` | `side-lit` | `paper` | decorative | none | 1.29:1 |
| `map-plate-edge` | `rim` | `paper` | decorative | none | 2.03:1 |
| `map-plate-edge` | `rim-lit` | `paper` | decorative | none | 4.76:1 |
| `map-cell-line` | `rim` | `paper-2` | decorative | none | 1.79:1 |
| `map-cell-floor` | `cell-floor` | `paper-2` | decorative | none | 1.04:1 |
| `map-mark-committed` | `class-committed` | `cell-floor` | non-text | 3:1 | 9.29:1 |
| `map-mark-planned` | `class-planned` | `cell-floor` | non-text | 3:1 | 7.81:1 |
| `map-mark-optional` | `class-optional` | `cell-floor` | non-text | 3:1 | 6.88:1 |
| `map-mark-guarded` | `class-guarded` | `cell-floor` | non-text | 3:1 | 5.78:1 |
| `map-mark-committed` | `class-committed` | `top-lit` | non-text | 3:1 | 7.57:1 |
| `map-mark-planned` | `class-planned` | `top-lit` | non-text | 3:1 | 6.38:1 |
| `map-mark-optional` | `class-optional` | `top-lit` | non-text | 3:1 | 5.50:1 |
| `map-mark-guarded` | `class-guarded` | `top-lit` | non-text | 3:1 | 4.63:1 |
| `map-mark-planned` | `class-planned` | `paper` | non-text | 3:1 | 8.38:1 |
| `map-mark-optional` | `class-optional` | `paper` | non-text | 3:1 | 7.46:1 |
| `map-hover-ring` | `accent` | `cell-floor` | non-text | 3:1 | 12.31:1 |
| `map-hover-ring` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-hover-cell` | `accent` | `paper-2` | non-text | 3:1 | 11.82:1 |
| `map-hover-cell` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-selected-fill` | `accent` | `cell-floor` | non-text | 3:1 | 12.31:1 |
| `map-selected-fill` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-selected-cell` | `accent` | `paper-2` | non-text | 3:1 | 11.82:1 |
| `map-selected-cell` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-bestfit-ring` | `accent` | `cell-floor` | non-text | 3:1 | 12.31:1 |
| `map-bestfit-ring` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-home-cell` | `accent` | `paper-2` | non-text | 3:1 | 11.82:1 |
| `map-home-cell` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-trace-line` | `accent` | `paper-2` | non-text | 3:1 | 11.82:1 |
| `map-trace-line` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-trace-line` | `accent` | `paper` | non-text | 3:1 | 13.36:1 |
| `map-trace-selected` | `ink` | `cell-floor` | non-text | 3:1 | 13.86:1 |
| `map-trace-selected` | `ink` | `top-lit` | non-text | 3:1 | 11.09:1 |
| `map-focus-outline` | `accent` | `paper-2` | non-text | 3:1 | 11.82:1 |
| `map-focus-outline` | `accent` | `top-lit` | non-text | 3:1 | 9.85:1 |
| `map-focus-outline` | `accent` | `paper` | non-text | 3:1 | 13.36:1 |
| `map-faded` | `edge @ 0.12` | `cell-floor` | exception | none | 1.42:1 |
| `map-text-name` | `ink` | `paper` | text | 4.5:1 | 15.04:1 |
| `map-text-name` | `ink` | `paper-2` | text | 4.5:1 | 13.31:1 |
| `map-text-name` | `ink` | `top-lit` | text | 4.5:1 | 11.09:1 |
| `map-text-count` | `count` | `paper` | text | 4.5:1 | 12.23:1 |
| `map-text-count` | `count` | `paper-2` | text | 4.5:1 | 10.82:1 |
| `map-text-selected` | `accent` | `paper` | text | 4.5:1 | 13.36:1 |
| `map-text-selected` | `accent` | `paper-2` | text | 4.5:1 | 11.82:1 |
| `map-text-tag` | `muted` | `paper` | text | 4.5:1 | 6.76:1 |
| `map-text-tag` | `muted` | `paper-2` | text | 4.5:1 | 5.98:1 |
| `map-text-tag` | `muted` | `top-lit` | text | 4.5:1 | 4.99:1 |
| `map-label-leader` | `muted` | `paper` | non-text | 3:1 | 6.76:1 |
| `map-label-leader` | `muted` | `paper-2` | non-text | 3:1 | 5.98:1 |
| `map-label-leader` | `accent` | `paper` | non-text | 3:1 | 13.36:1 |
| `map-label-leader` | `accent` | `paper-2` | non-text | 3:1 | 11.82:1 |
| `ink-strong` | `ink-strong` | `ink` | text | 4.5:1 | 15.23:1 |
| `ink-strong` | `ink-strong` | `accent` | text | 4.5:1 | 13.53:1 |
| `rule` | `rule` | `paper` | decorative | none | 1.29:1 |
| `rule-solid` | `rule-solid` | `paper` | decorative | none | 1.78:1 |
