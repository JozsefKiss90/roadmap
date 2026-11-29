# 03: Frame and record: arc map, navigation and sources page

**What to build:** The owner opens the set on a cover page that draws the whole arc as a map of its acts, and uses that map as the page index. From any page they move by keyboard and by click, see which act the page belongs to and where they are in the set, and can open any page by its own address. The closing page lists every source, what it measures, its limits and its grade, so that the method is on the record.

Pages not yet built by other tickets appear in the index from the page plan and open as an empty panel with their headline, so navigation can be judged before the set is complete.

**Blocked by:** 02 (the page plan and the ledger's source records).

**Status:** done

- [x] The cover page shows the acts of the arc as one drawing made with the diagram-design skill, and each act and page in it opens its page
- [x] Every page shows its act marker and its position in the set
- [x] Arrow keys and on-page controls move between pages; each page has a direct address that opens it on load
- [x] The sources page lists each source with what it measures, what it leaves out and its grade, all taken from the ledger
- [x] The sources page states that the reports describe the United States and OECD countries
- [x] The probe reports the full page list in plan order and the current page after each move
- [x] Both pages pass the per-page checks (60 words, grade, source marks, contrast, no outside request, no console error) and their exported images have been viewed

## Done

- Pages: the arc map is page 1 (`#arc`) and the sources page is page 26 (`#sources-and-method`), the numbers the page plan gives them. The images are `export/01-arc.png` and `export/26-sources-and-method.png`.
- Drawings: `scripts/draw-frame.ts` writes `diagrams/01-arc.html` and `diagrams/26-sources-and-method.html` from the page plan and the ledger. `npm run drawings` runs it. The arc map is a timeline drawn as a route map. The sources page is a tree: the ledger, then the four grades, then the sources. Both pass the skill's `self_check.py` and `verify_geometry.py`.
- What a source leaves out comes from its row on page 26 and carries that row's claim id. The five sources with no row there (the two transcripts, the brief and the two AI 2027 files) show the first sentence their rows share most.
- Navigation:
  - The set is the page plan (`src/set.ts`). A page not built yet opens as an empty panel with its planned headline.
  - The probe lists all 26 pages in plan order, each with `built`. The check and the export measure only built pages.
  - The arrow keys and Page Up/Down step through the pages; Home and End jump to the first and last. The footer has controls for the arc map, the previous page and the next page. Each segment of the act marker opens its act's first page.
  - The check's new `nav` measurement (`scripts/navigation-check.mjs`) covers all of these, every stop and station on the map, and every address on load.
- Check fixes:
  - Strokes: the contrast measure skipped every stroke, because `Number("1.2px")` is NaN. It now uses `parseFloat`.
  - Avoid lists: the plural rule matched "states" for "stat". It now adds "es" only after s, x, z, ch or sh.
  - Source records: the number rule now exempts text inside `[data-source-record]`. That is a source's own record from the ledger, such as Digital Planet's "784 US occupations".
- Open for the owner:
  - The "Six" in page 1's headline is carried as page furniture (`data-chrome`), not as a claim.
  - The 13px text on the sources page is dense. It is left for fine tuning.
  - Only the conceptual grade mark is styled here (in `src/frame.css`). Other tickets style the other grades.
