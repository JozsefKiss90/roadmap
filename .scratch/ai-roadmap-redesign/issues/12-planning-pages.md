# 12: Planning pages

**What to build:** The three pages of the Plan act, which turn the findings into something the owner can plan from in the short and the long term:

- "Where to build": an opportunity map that places candidate areas by how durable they are against platform absorption.
- "What to start now, and the phases after": the immediate tasks scoped for this quarter, then milestones laid out in phases with their dependencies.
- "Risks, pitfalls and gaps": risks ranked by likelihood and effect with a mitigation for each; pitfalls named as things to avoid; and a gap view of the questions no source answers and where sources disagree.

Every item is derived from ledger rows and points back to the pages that justify it, by the addresses in the page plan. The AI 2027 roadmap may support these pages, but nothing is copied from it: no drawing, no section, no wording.

**Blocked by:** 02.

**Status:** done

- [x] Each page's drawing is made with the diagram-design skill (for example quadrant, Gantt with dependencies, risk grid) and kept as a standalone source
- [x] Every opportunity, task, milestone, risk and pitfall points to at least one earlier page and to the claim ids behind it
- [x] Items resting only on commentary claims are marked as such
- [x] Each risk has a likelihood, an effect and a mitigation
- [x] The gap view records the unanswered questions and disagreements from the ledger, and that the reports describe the United States and OECD countries, not the owner's own setting
- [x] Nothing is copied from the AI 2027 roadmap, and any claim taken from it has a ledger row
- [x] Each page stays within 60 words outside the drawing's labels; if the content does not fit, the page plan is split rather than the limit broken
- [x] The pages pass the per-page checks, use tokens only, and their exported images have been viewed

## Done

- The Plan act is six pages, not three: the page plan (ticket 02) split the starting plan's pages 18 and 19. They are 20 `where-to-build` (quadrant), 21 `start-now` (kanban), 22 `phases-after` (Gantt with dependencies), 23 `risks` (likelihood-by-effect grid with mitigations), 24 `pitfalls` (fishbone) and 25 `gaps` (matrix of gaps by source).
- The drawings are generated from `ledger.json` and `page-plan.json` by `infographics/scripts/draw-plan.ts`, which `draw.ts` calls. Their standalone sources are `diagrams/20-where-to-build.html` to `diagrams/25-gaps.html`, and each passes the diagram-design skill's `self_check.py` and `verify_geometry.py`. The pages are in `infographics/src/plan-act.ts`, with `plan-act.css` adding grade marks for commentary (dashed line) and conceptual (solid line, no fill).
- Every planning item is a `data-plan-item` group. It carries the rows it draws (`data-claim`), the rows on earlier pages it rests on (`data-cites`) and the earlier pages behind it (`data-refs`). It draws those pages as links to their addresses, and its tooltip lists them. The refs are worked out from the ledger: the pages of the item's rows and of their related rows. Where those links reach no earlier page, the script gives the page by hand with the reason, in five places: the baseline (8, 12), checkable work (2), saying what good work is (14), paying work (21) and governance (2).
- An item is drawn dashed when its rows, and the related rows behind its refs, are all commentary. The likelihood and effect of each risk, and the places on the opportunity map, are a reading of the rows, not a measure, and the drawings say so.
- The gap page draws all 20 rows of the ledger's gaps list. Its lede, and the focal row, say that the reports describe the US and OECD and EU countries, not the owner's own setting.
- `npm run check`: everything passes except two expected failures, 1b (needs the whole set) and 9. Measurement 9 fails only because most of the earlier pages it links to are not built in this branch; it should pass once the set is merged (ticket 13).
- Open for the owner:
  - The page plan's headline for page 24 said "wrapper products". The glossary avoids "wrapper", and measurement 8 fails a page that shows it, although "Wrapper product" is itself a glossary term. The headline is now "building what a provider will absorb", in both the page and `page-plan.json`.
  - Measurement 8 also matches "states" against the avoided word "stat", so a page cannot say "United States". Page 25 says "the US".
  - The kanban board shows bare counts, not WIP limits, because these tasks have none.
  - The gap matrix has 20 rows, beyond the heatmap type's seven-row budget. Dropping or merging gaps would hide them, so it keeps every row.
