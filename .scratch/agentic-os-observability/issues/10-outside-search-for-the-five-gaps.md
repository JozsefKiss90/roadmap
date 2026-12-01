# 10: Outside search for the five gaps

Type: research
Status: resolved
Blocked by: 09
Map: [Agentic OS observability increment](../map.md)

## Question

The matrix sweep of ticket 09 left five gaps that no catalogued tool, settled choice or FounderOS module fills. Which tool fills each, under the eligibility rule of ticket 09 (permissive licence, a commit in the last 12 months, Linux and Node 22, fits the stack, does not act on its own)?

1. **Obsidian syntax in remark.** Is there a permissively licensed plugin for wikilinks, embeds and callouts that works in both directions, or do we write our own handlers? Ticket 01 found `@flowershow/remark-wiki-link` 4.1.0 published broken and `remark-obsidian` under GPL-3.0.
2. **Frontmatter that keeps its bytes.** Which parser lets an edit be spliced into frontmatter while every untouched byte stays as it was: the `yaml` package's document mode, `gray-matter`, or another?
3. **Property testing.** Which library runs the fixed-point test on every note under Vitest? `fast-check` is the likely one.
4. **Accessibility checking.** Which checker runs under Vitest or Playwright? `axe-core` is the likely one.
5. **Markdown lint.** Can an existing lint enforce the closed markdown feature list of ticket 05, or does the vault lint cover it alone?

For each, report the choice, its licence, its last release, what was tried, and whether it earns a matrix row under ticket 09's rule.

Not part of this search: file watching and SQLite bindings (next increment), graph layout and metrics (copied from FounderOS with `d3-force`), charts (the G kit's own), motion and 3D (deferred).

## Answer

Findings: [`research/10-outside-search-for-the-five-gaps.md`](../research/10-outside-search-for-the-five-gaps.md). The owner reviewed them and approved the recommended choices on 2026-12-01.

1. **Obsidian syntax in remark:** `@quartz-community/remark-obsidian` 2.2.6 (MIT, released 2026-11-27) for markdown to tree and back. Our own handlers stay for the HTML direction, because no plugin surveyed carries Obsidian nodes through HTML. No matrix row: it lives inside the `unified` row.
2. **Frontmatter that keeps its bytes:** `yaml` 2.9.1 (ISC, released 2026-09-11). Find the node with `parseDocument` and splice by its `range`, or edit through the CST. Never write back with `Document.toString()`, `gray-matter` or `js-yaml`; each loses bytes. Earns a matrix row.
3. **Property testing:** `fast-check` 4.11.0 (MIT, released 2026-11-21), called from plain Vitest tests. `@fast-check/vitest` 0.6.0 needs Vitest 4.1 or later, so it is not used while the stack is on Vitest 2. `fast-check` earns a matrix row; the connector does not.
4. **Accessibility checking:** Siteimprove Alfa 0.84.4 (`@siteimprove/alfa-playwright` and `@siteimprove/alfa-test-utils`, MIT, released 2026-11-17) under Playwright. `axe-core` is MPL-2.0, which ticket 09's rule does not admit, and no exception is granted. Alfa earns a matrix row.
5. **Markdown lint:** no existing lint has a closed-list rule. The vault lint covers it alone, with a short rule that walks the Markdown Engine's own tree. No matrix row.

What the search found against earlier tickets:

- `@flowershow/remark-wiki-link` has no working 4.x release to pin (ticket 01 suggested one), and its licence files disagree.
- The one-pass fixed point of ticket 01 held only with wikilinks and callouts on. With every plugin syntax on, `fast-check` found an input that needs two passes.
- `remark-frontmatter`, `remark-gfm`, `remark-rehype` and `rehype-remark` each had their last commit before the 12-month cutoff of 2025-12-01.

Still open, not settled by the approval:

- The lint needs highlight, tag and comment parsing on to see those constructs, while the one-pass fixed point held only with them off.
- The allow-list in the findings also rejects block quotes, images, thematic breaks and strikethrough, which ticket 05 names in neither of its lists.
- Whether the activity clause applies to each package inside the `unified` row or to the row as a whole.

The three matrix rows were added on 2026-12-01: `yaml` in 3B, `fast-check` and Siteimprove Alfa in 5D.
