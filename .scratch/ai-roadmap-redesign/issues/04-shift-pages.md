# 04: Shift pages in SVG

**What to build:** Three pages of the Shift act that tell the owner what is newly delegated and how fast the ground is moving:

- "Agents take linked tasks, not single answers": an agentic AI system compared with earlier systems, with its components (OECD competition paper, figures 1 and 2).
- "Model makers are moving into the niches built on them": a timeline of the labs' launches with the market reaction to each (source 1).
- "Ten trends are five forces": the ten 2027 trends grouped by what they act on: labour, software supply, infrastructure, security, robots (source 2).

The second and third pages rest on the transcripts, so their claims are commentary and are drawn with commentary weight, visibly different from measured figures.

**Blocked by:** 02.

**Status:** done

- [x] Each page has one central drawing made with the diagram-design skill, kept as a standalone source, with one focal element
- [x] Every number and finding on the pages carries a claim id from the ledger and a source mark that can be opened
- [x] Commentary claims are drawn in the commentary treatment and the page's grade says so
- [x] Figures taken from the OECD paper name the figure they come from
- [x] Motion (paths drawing in, values counting up) is SVG only, and each page has a still with the same claim ids under reduced motion
- [x] The pages pass the per-page checks, use tokens only, and their exported images have been viewed for overlap, clipping and placeholders

## Done

- Pages 2 (`agents-take-linked-tasks`, conceptual), 4 (`labs-move-into-niches`, commentary) and 5 (`ten-trends-five-forces`, commentary), with page numbers from `page-plan.json`. Each page uses only the claims the plan gives it.
- The drawings are generated from the ledger by `infographics/scripts/draw-shift.ts` into `diagrams/02-…`, `04-…` and `05-…`. They are a flowchart with an architecture inset, a timeline and a nested drawing. Each passes the diagram-design skill's `self_check.py` and `verify_geometry.py`. The focal elements are the plan-act-observe-adjust loop, the Thomson Reuters fall and the labour group.
- Commentary treatment: dashed outlines and the words "as stated", "as relayed" and "unchecked". Conceptual treatment: outlines with no fill. The grade glyphs for conceptual (an outline) and commentary (a dashed outline) are in `src/styles.css`.
- Page 2 names OECD figures 1 and 2 in its drawing and its source mark. It also carries the CC BY adaptation notice and the IMDA credit for figure 2.
- Motion lives in `src/motion-paths.ts`: connectors and the loop draw in, the share price falls grow down, and the values count up. Under reduced motion each page shows the still, with the same claim ids.
- `npm run check` passes all measurements except the expected failures 1b and 9. The exports are `export/02-…`, `04-…` and `05-…`, and I viewed them: no overlap, no clipped text, no placeholder.
- Open for the owner:
  - Source 1 gives no dates within a year, so page 4 orders its launches by year and in the order the commentator lists them, not to scale.
  - Three of page 5's trends (zero-dependency minimalism, self-hosting and data centres in space) are drawn by name only, under `s2-ten-trends`. The ledger has rows for self-hosting and data centres in space, but those rows name no page.
