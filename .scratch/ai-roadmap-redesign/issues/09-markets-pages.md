# 09: Markets pages

**What to build:** The two pages of the Markets act that tell the owner who captures the value:

- "Four ways competition can weaken": inputs, lock-in, steering and co-ordination on one drawing, showing where a supplier can disadvantage a rival or a user (OECD competition paper). Policy analysis with no figures of its own is graded conceptual with its source named.
- "Working knowledge flows to the provider": a flow of prompts, procedures and usage from a company into a model provider, showing what leaks and where it can be stopped, with the open-weights exit and its stated shares (source 1, commentary).

**Blocked by:** 02.

**Status:** done

- [x] Each page has one central drawing made with the diagram-design skill (the flow as a Sankey or data flow), kept as a standalone source, with one focal element
- [x] The four mechanisms each point to their place in the OECD paper
- [x] The flow marks each point where the leak can be stopped, and the open-weights shares are drawn in the commentary treatment
- [x] Every number and finding carries a claim id and a source mark
- [x] The flow's motion is SVG, and each page has a still with the same claim ids under reduced motion
- [x] The pages pass the per-page checks, use tokens only, and their exported images have been viewed

## Done

- The page plan (ticket 02) split the starting plan's page 14 in two, so the Markets act has three pages: `four-ways-competition-weakens` (15), `working-knowledge-flows` (16) and `open-weights-exit` (17). This ticket builds all three. The page specs are in `infographics/src/pages/markets.ts`.
- The drawings come from `infographics/scripts/draw-markets.ts`, which `draw.ts` calls. Their standalone sources are `diagrams/15-four-ways-competition-weakens.html`, `diagrams/16-working-knowledge-flows.html` and `diagrams/17-open-weights-exit.html`. They are a quadrant (four named cells around a hub), a data flow and a bar-and-dumbbell chart with a flowchart inset. All three pass the diagram-design skill's `self_check.py` and `verify_geometry.py`. The images are `export/15-*.png`, `export/16-*.png` and `export/17-*.png`.
- Focal elements: page 15, the hub with the concentration figure (more than 84%); page 16, the working-knowledge node and its route into the hosted model; page 17, the 60% bar.
- Grades are drawn as lines: conceptual (the OECD paper) dashed, commentary (the transcript) dotted. The grade marks for conceptual and commentary are in `src/pages/markets.css`, because these are the first pages with those grades.
- Each OECD mechanism carries its pages and its numbered part of the paper (for example `pp. 23–25 · §3.2.1`). The word "section" is on the glossary's avoid list, so the § sign is used.
- Page 16 draws its three stop points (A, B, C) on the routes, with a key beneath. Its motion is SVG: pulses run along every route. Under reduced motion, and in the export, the routes stand alone. Page 17's bars grow through the existing `data-grow` motion.
- Cross-references between the pages, and the 0%/100% scale on page 17, are marked `data-chrome`, so the number check does not read them as claims.
- `npm run check` passes every measurement except the expected 1b and 9. Word counts: 49, 53 and 44.
- Open for the owner:
  - Page 16 is drawn as a data flow, not a Sankey, because no claim gives a quantity for any route. Band widths would invent one.
  - The AT&T goal (70 to 80%) has no `value` in the ledger. The drawing reads the range from the row's wording.
