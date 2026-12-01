# 10: Outside search for the five gaps

Type: research
Status: open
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
