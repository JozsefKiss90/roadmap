# 38: The two-column layout at 1024 px

**What to build:** Below the wide layout and down to 1024 px, Jarvis has two columns: focus and stack findings stacked on the left beside the centre, with the lower row placed as the direction stage decided. See the [Jarvis spec](../spec-jarvis.md), section "Layout", story 10.

**Blocked by:** 27, 30, 34, 35, 36, 37

**Status:** done

- [x] From 1024 px up to the wide layout, focus and stack findings stack on the left and the centre fills the right.
- [x] The lower row keeps Usage and the skills catalogue, and the brain observatory sits where ticket 37 decided.
- [x] There is no phone layout.
- [x] The full Playwright run (regions and placement, the click path, reloads, keyboard reach) passes at 1024 px as well as at 1440 px, and Alfa passes at both widths.

**Build notes:** Built on branch `ticket-38` (`cab0cbb`), merged into `jarvis-34-38`. Two columns from 1024 to 1279 px (`@media (max-width: 1279px)`): focus above stack findings in a 300 px left column, the centre on the right; the lower row is Usage beside the skills catalogue with the brain observatory full width under them, as ticket 37 decided. Playwright runs every spec at 1440 (`vault`, `day-one`) and 1024 (`vault-1024`, `day-one-1024`): 218 passed, 2 skipped (each width's other scroll test), Alfa included. Also fixed a real flaky bug: `NoteView` re-wrote the note body on re-render and dropped the wikilinks' hrefs; the HTML object is now memoised, with a regression test. Owner-confirm: focus and findings split the left column's height evenly (316 px each), so a richly filled focus panel scrolls.
