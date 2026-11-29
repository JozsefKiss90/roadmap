# 14: Colouring

**What to build:** The set's own identity. The first prototype wears the repo's style guide as it stands; after this ticket the owner sees a palette and type chosen for this set, an act that can be recognised by its colour, and four evidence grades (measured, modelled, conceptual, commentary) that can be told apart at a glance and without relying on colour alone.

The change is made in the named tokens. Pages and drawings are not edited to carry colour or font values. The repo's style guide itself is not changed.

**Blocked by:** 13.

**Status:** done

- [x] A palette and type choice for the set is proposed to the owner with examples on real pages (including the balance page and one 3D page) and one direction is agreed
- [x] The identity is applied through tokens only; no page or drawing holds a colour or font value
- [x] Each evidence grade has its own treatment that survives greyscale
- [x] The 3D drawings and their stills take the new tokens and match each other
- [x] The contrast contract holds on every page: 4.5:1 for text, 3:1 for marks
- [x] The check command passes, all images are exported again, and every image has been viewed

## Done

**The direction.** The owner named it while the proposals were being prepared: "use the dark mode features of obelisk-hologram.html for the coloring". No other direction was built. The examples on real pages are the 26 exported images, the balance page (18) and the three 3D pages (3, 7, 18) among them.

**The identity** is `identity.json` at the feature root, "Obelisk dark". `npm run tokens` writes `diagrams/tokens.css` from it. The repo's style guide is unchanged and still gives the stroke widths and radii.

- Ground, ink, muted and Signal Mint are the hologram's values (`framework-map/prototypes/obelisk-r3f`: `src/spec.ts` TOKENS, `src/styles.css`).
- Each act has a colour, and a page's accent is its act's colour: Shift the planned blue, Exposure the guarded red, Inside work the optional lavender, Markets the count gold, Balance Signal Mint, Plan the committed green. Frame and Record share the stone's grey.
- Type: Marcellus for titles (the hologram's display face), Geist and Geist Mono as before. Marcellus is wider than the face the pages were laid out for, so the identity carries a `titleScale` of 0.78 that every title-face size is multiplied by.
- Grades: the mark at the top right of a page is a chip in the grade's own line and fill (measured a solid fill, modelled a solid outline, conceptual dashed, commentary dotted). The broken lines in the drawings come from two tokens each. No grade uses colour; a greyscale crop of the four chips was viewed.

**Departures from the hologram**, for the owner to accept or change:

- `rule` and `rule-solid` are a step lighter than the hologram's (a translucent ink hairline, and `#5f6471`, which is 3.3:1 on the stage), because here they frame cards on the bare stage. `soft` (`#8f8b84`) and `link` (`#7fdcff`) are not hologram values.
- The hologram uses Marcellus only for its tier numerals; here it sets every headline and title.
- Marcellus has no italic. The italic notes in the drawings are slanted by the browser.

**What changed besides values.** The ticket says pages and drawings are not edited to carry values, and none holds one. These edits were still needed and name tokens only: title-face sizes take `--title-scale`; grade lines take `--dash-*`; a luminance mask on page 16 takes `--mask-*` instead of ink colours, which a dark identity inverts; the act name and the arc map's stations take the accent; the six copies of the standalone drawing page became one (`scripts/standalone.ts`), so the faces are named once; each station on the arc map has a hit area over its name and dot.

**The check.** `npm run check:tokens` is new and runs in under a second: no source of a page or drawing holds a colour or font value, `fonts.css` declares the identity's families and no other, every text colour and act colour is 4.5:1 on both grounds, and the two broken grade lines differ. `npm run check` runs it as measurement t. The marks' 3:1 is measured on the built pages by measurement 5.

**Left for the owner or for fine tuning (ticket 15):**

- Frame and Record share one colour, and Balance has the default accent's mint; Plan's green sits near it.
- Lines that are not grade lines still use their own dash patterns (not significant on page 14, the zone's edge on page 19, the trace on page 3, the dividers); in greyscale some can be read as a grade line.
- The grade chip's border uses the CSS dashed and dotted styles, not the `--dash-*` tokens.
- Page 20's headline breaks at the hyphen in "hands-on".
- Headlines are 50 px on the panel, down from 64 px, so that they run as long as before.
