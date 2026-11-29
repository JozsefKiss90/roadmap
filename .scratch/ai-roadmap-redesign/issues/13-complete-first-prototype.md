# 13: Complete first prototype

**What to build:** The first prototype as the brief asks for it: a complete version. The owner opens one file with no network and reads the whole arc, every page present with its final content and drawing, pages that share a finding pointing at each other, and one image per page ready to drop into a slide or a note.

This ticket joins the work of the page tickets, resolves the links between pages, and gets the check command to pass with no expected failures.

**Blocked by:** 03, 04, 05, 06, 07, 08, 09, 10, 11, 12.

**Status:** done

- [x] All nine measurements of the check command pass on the built set, with no expected failures left
- [x] Every page in the page plan is built; no placeholder panel remains
- [x] Cross-references from the ledger's related claims appear on the pages and open the right page; the balance drawing's source marks and the planning items' links resolve
- [x] Every ledger row marked as used appears on the page it names, and unused rows are marked as unused
- [x] One 1920×1080 image exists per page; the implementing agent has viewed every one and reports overlap, clipped text and placeholders, fixed or listed
- [x] The balance page has been compared again with the original image part by part
- [x] The three 3D drawings hold a steady frame rate on a mid-tier laptop, with the observed figures reported
- [x] The set reads at laptop and at large-screen sizes
- [x] Nothing outside this feature's folder has changed

## Done

- `npm run check` passes every measurement on the 26 built pages, with nothing left on the expected-failure list. It now measures three things beside the spec's nine: moving between pages (`nav`, from ticket 03), cross-references (`x`) and the fit at two window sizes (`fit`). It stops itself after 15 minutes, because one run by a reviewing agent hung for 45 minutes; the hang did not repeat in three later runs and its cause is not known.
- Cross-references: every page that shares a finding with another has a "Related" mark in its footer. It opens the list of those pages, each a link to its address, with one shared finding in the ledger's words. Two pages share a finding when a ledger row is on both, or a row on one is related to a row on the other (`infographics/src/related.ts`). There are 180 cross-references; the check opens every one and confirms the page it shows. The check also confirms that every link inside the set, including the balance drawing's source marks and the planning items' links, opens a built page. It does not judge whether such a link names the best page.
- Ledger rows: 215 rows are used and each is drawn on the page it names (measurement 2). The other 121 are marked unused by naming no page (`"pages": []`); the ledger check now fails a row that has no pages list at all.
- Faults the new measurements found, all fixed:
  - On a 1366×768 laptop the panel sat 277 px to the right and was cut off.
  - Leaving a page before its motion ended put an error in the console.
  - The list a source mark or Related mark opens could run past the window with no way to scroll.
  - Text on page 26 was 5.5 px on the laptop, and on page 3 it was 7 px. Page 26 is re-laid as rows by grade and no longer draws what each source measures; that, and the licence, are in the record its source mark opens. Page 3's labels are larger. The smallest text in the set is now 12 px on the 1920 panel, which is 8.5 px on the laptop; the check fails anything smaller.
- Other fixes: commentary marks inside the drawings of pages 4, 5, 6 and 20 to 24 are dotted, as the commentary grade's mark is (they were dashed, the conceptual grade's line). On page 20 a label ran past the map's frame; two areas moved left. Page 8's lede lost one word to make room for the Related mark. Source records no longer print a doubled full stop.
- Images: all 26 exported images were viewed after the last change to each. No placeholder, no clipped text and no overlap remain. Tight but not touching: page 3's Tooling and Data labels; page 10's "physical work is scaled down" beside the least-vulnerable list.
- Balance page against the original image, part by part: every box, both loops in the original's order, both exits of the bottleneck, both footnotes and the framework mark are present. Still departing, as ticket 10 records: the two pointer arrows from the "Conditional pathway" notes and the two curved arrows over the beam are not drawn, the bridge is an anchor, "Sustainable dynamic equilibrium" sits under the base, and red and green are not used.
- Frame rates on the owner's laptop (RTX 4060 Laptop GPU, Chrome, 1920×1080), over six seconds of opening, closing and turning: page 3, 57 fps; page 7, 58 fps; page 18, 60 fps; 95% of frames within 17 ms on all three. The first press of the button on pages 3 and 7 costs one frame of 150 to 180 ms. With Chrome's software renderer, the floor for a machine with no GPU: 28, 25 and 17 fps.
- Page 3's leaders were checked with the stack turned: each stays on its layer. While turned, the bottom layer can cross the attribution line under the drawing.
- Nothing outside this feature's folder has changed.
- Open for the owner:
  - Page 26 dropping "what it measures" from the drawing departs from the spec's page plan row ("Each source, what it measures, its limits, its grade"). The alternative is text too small to read on a laptop, or a second sources page.
  - The Related list is long on some pages (18 pages on page 25, 13 on page 18), because any related row counts. A stricter rule, such as only a row on both pages, would shorten it.
  - Reading at large-screen size is checked only as the panel fitting the window; text size is checked at the laptop size.
  - The dotted commentary line has four slightly different dash patterns across the draw scripts. The colouring ticket (14) owns the grades' final look.
  - Page 14 uses a dashed cell for "not significant", which elsewhere is the conceptual grade's line.
  - The empty-panel component for a page not built yet is still in the code, unused now that every page is built.
