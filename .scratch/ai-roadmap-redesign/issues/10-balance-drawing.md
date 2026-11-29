# 10: The balance drawing, redrawn and animated

**What to build:** The page "What keeps AI disruption in balance", the centre of the set. The owner sees the original image redrawn in the set's identity: the two loops run as motion along their paths, and the scale, in 3D, tips as the owner moves between the thin and the thick human residual. The reabsorption bottleneck reads as the place where both pathways meet.

Keep every part and relation of the original image in this feature's folder: the task bundle changing through automation, augmentation and workflow redesign; the two conditional pathways; displacement pressure and employment anchors on the two pans; the reabsorption bottleneck (vacancies, skills, location, wages, transition time) and its two exits; the reinforcing contraction loop and the balancing response loop; sustainable dynamic equilibrium at the centre; the two footnotes; and the mark that it is a conceptual framework, not a calibrated forecast. Replace text boxes with icons and short labels wherever the meaning survives.

Parts that a report supports carry a source mark leading to the page with that evidence, by the addresses in the page plan: workflow redesign and education to the education page, the residual's judgment and physical work to the occupations page and the tasks page.

**Blocked by:** 05 (the 3D pattern and the still fallback).

**Status:** done

- [x] A part-by-part comparison with the original image is written up, and no part or relation is missing
- [x] The two loops animate along their paths and are told apart as reinforcing and balancing
- [x] The owner can choose the thin or the thick residual, and the 3D scale tips to match
- [x] The page is graded conceptual and keeps the "not a calibrated forecast" mark and both footnotes
- [x] Supported parts carry source marks that open the evidence pages
- [x] A still version made with the diagram-design skill shows the whole system with the same claim ids, under reduced motion, when 3D cannot start, and in the exported image
- [x] The page stays within 60 words outside the drawing's labels, uses tokens only and passes the per-page checks
- [x] The implementing agent reports the frame rate and has viewed the exported image

## Done

- The page is page 18, `what-keeps-it-in-balance` (balance act, conceptual), in `infographics/src/pages/what-keeps-it-in-balance/`. `balance.ts` describes the parts, their words and claim ids once; the still and the 3D scene both read it. The headline is the page plan's finding, "Human residuals shape displacement; feedback loops decide adjustment" (the image's subtitle, `bal-thesis`); the image's title, "What keeps AI disruption in balance", is the drawing's title.
- The still is `diagrams/18-what-keeps-it-in-balance.html`, written by `infographics/scripts/drawings/18-what-keeps-it-in-balance.ts`. Each feedback loop is a diagram-design loop (`type-loop.md`): stations clockwise from the top, joined by same-radius arcs. The image gives each loop three stations and no hub, so the type's five-station floor and its hub are not used. It passes the skill's `self_check.py` and `verify_geometry.py`. The exported image is `export/18-what-keeps-it-in-balance.png`, and it has been viewed beside the original.
- The 3D scene is `Scale3D.tsx`. Only the scale is 3D: its base, column, beam, pans and chains, under an orthographic camera set to the still's view, so at rest it lands where the still draws it. The rest is the still's own `<svg>` laid over the canvas, so both carry the same claim ids. The owner chooses a residual by pressing its box (mouse or keyboard); the scale tips to that side, and pressing it again sets it level. A thin residual lowers the displacement pressure pan, a thick one the employment anchors pan. Dragging turns the scale a little. What stands on a pan, and its name, move with the pan.
- The loops: four tokens run round each ring for as long as the page is shown. The reinforcing contraction is marked R, drawn in the accent with a heavier line, and its tokens speed up and grow through each cycle. The balancing response is marked B, drawn in ink, and its tokens slow and shrink. So the two are told apart by letter, line and movement, not by colour alone. The loops do not depend on the chosen residual: the image's second note says a thick residual does not guarantee vacancies or demand. The tokens are a flow, so the probe's settled follows the scale only.
- Source marks in the drawing ("↗ page 14") are links to the evidence pages by their page-plan addresses: workflow redesign and retraining to page 14 (education), the thick residual's judgment and physical work to pages 10 (occupations) and 12 (tasks). The page's own source marks open the balance image and the owner's brief.
- Frame rate: 60 fps (p95 frame 17 ms) on the owner's laptop (RTX 4060 Laptop GPU, headless Chrome, 1920x1080) with the loops running, while tipping and while turning; 50 to 60 fps with Chrome's software renderer (SwiftShader).
- Check: every measurement passes. Measurement 9 passes now that page 18 is built, so its entry is removed from EXPECTED in `scripts/check.mjs`. The page has 44 words outside the drawing.
- Shared changes: one import and one entry in `src/plan.ts`; one import and one call in `scripts/draw.ts`; EXPECTED emptied in `scripts/check.mjs`. `Drawing3D.tsx`, `three.css`, `styles.css`, `probe.ts`, `Page.tsx` and `package.json` are unchanged. Navigation is unchanged: the page plan's addresses are whole pages, so nothing needs to open a part of a page.
- The fallback was run: with WebGL switched off (Chrome's `--disable-3d-apis`) the page shows its still, with no canvas, all 17 claim ids and no console error.

### The original image, part by part

| Part or relation of the original | Where it is in the redraw |
|---|---|
| Title "What keeps AI disruption in balance?" | The drawing's title (read by screen readers, and the heading of the standalone source). The page's headline is the page plan's finding |
| Subtitle "Human residuals shape displacement; feedback loops determine adjustment" | The page headline (`bal-thesis`), in the page plan's wording, "decide" |
| "AI changes the task bundle" box | Top centre box, same words (`bal-task-bundle`) |
| "Automation · augmentation · workflow redesign" | Three icons with their words inside that box; workflow redesign carries a source mark to page 14 |
| Arrows from the task bundle to the two residuals | Two right-angle connectors from the box's sides down to the residual boxes |
| Two "Conditional pathway (not a fixed list)" notes with their pointers | Italic notes beside each connector, left and right (`bal-pathways-conditional`). The small pointer arrows are dropped: each note sits on its connector |
| "Thin human residual: remaining work consolidated into fewer roles" | Left box under the task bundle (`bal-thin-residual`). In 3D it is the owner's first choice |
| "Thick human residual: human judgment, trust, accountability and physical work remain" | Right box, as "judgment · trust · accountability · physical work" (`bal-thick-residual`), with source marks to pages 10 and 12. In 3D it is the second choice |
| Arrow from the thin residual to the left pan | Arrow from the thin box down to the left end of the beam |
| Arrow from the thick residual to the right pan | Arrow from the thick box down to the right end of the beam |
| The scale: beam, pivot, column, two hanging pans | The scale at the centre (`bal-scale`): drawn level in the still, in 3D on the page |
| Two curved arrows over the beam (it can tip either way) | Not drawn: the 3D scale tips when a residual is chosen, and a hint between the residuals says so. The still shows the scale level |
| "Displacement pressure" on the left pan, with people and falling coins | Name beside the left pan; people, coins and a down arrow on the pan |
| "Employment anchors" on the right pan, with people and a bridge | Name beside the right pan; people and an anchor on the pan. The bridge is replaced by an anchor, which says the name |
| "Retention depends on demand" | Under "Employment anchors" (`bal-anchors-demand`) |
| Base: "Sustainable dynamic equilibrium" | The scale's base, with the name directly under it (`bal-equilibrium`). The name is not on the base itself: light text on a dark solid fails the contrast check as it is measured |
| Strip "Employment · purchasing power · accessible opportunities" | The line under that name |
| Lines from both pans down to the bottleneck | Two arrows from under the pans into the top of the bottleneck box |
| "Reabsorption bottleneck" box | Bottom centre box, the one box with a ground and a heavier line, so it reads as where both pathways meet (`bal-bottleneck`) |
| "Vacancies · skills · location · wages · transition time" | Five icons with their words inside that box |
| Exit "Insufficient absorption", to the left loop | Connector from the box's left side up into "Weaker sales and further job cuts", named above its line (`bal-insufficient`) |
| Exit "Sufficient absorption", to the right loop | Connector from the box's right side up into "Re-employment and restored spending", named above its line (`bal-sufficient`) |
| "Reinforcing contraction" loop | Left ring, marked R (`bal-contraction-loop`) |
| "Job and income losses" → "Lower household spending" → "Weaker sales and further job cuts" → back | The same three stations in the same order, clockwise. The ring is turned so that the exit enters from the bottleneck's side |
| "Balancing response" loop | Right ring, marked B (`bal-response-loop`) |
| "Employment and income gap" → "Income support, retraining and accessible jobs" → "Re-employment and restored spending" → back | The same three stations in the same order, clockwise; retraining carries a source mark to page 14 |
| "Reduces the gap" on the closing arc | Italic note beside the arc from re-employment back to the gap |
| Note "Response delays let contraction compound before recovery takes effect." | Bottom left, same words (`bal-delay`) |
| Note "A thick human residual protects tasks; it does not guarantee vacancies or demand." | Bottom centre, same words (`bal-thick-not-enough`) |
| Mark "Conceptual framework, not a calibrated forecast" | Bottom right (`bal-not-forecast`); the page is also graded conceptual at the top right |
| Colour: red for the thin side and contraction, green for the thick side and response | Not kept as colour: the prototype uses the style guide's tokens. The reinforcing loop is the one focal element (accent); the sides are told apart by position, name, letter and movement. The colouring ticket decides the rest |

No part or relation of the original is missing. Three small things are changed and named above: the two pointer arrows of the conditional notes, the two curved arrows over the beam, and the bridge on the right pan.
