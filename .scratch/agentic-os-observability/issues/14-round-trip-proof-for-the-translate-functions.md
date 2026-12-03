# 14: Round-trip proof for the translate functions

**What to build:** A note goes from markdown to HTML and back without losing meaning, and stops changing after one normalising pass. This ticket proves the spec's unproven decision that one parse configuration can serve lint, rendering and serialising, before anything is built on it. See the [Markdown Engine spec](../spec-markdown-engine.md), sections "Closed markdown feature list" and "Translation" (story 52), and the [research for ticket 10](../research/10-outside-search-for-the-five-gaps.md), which found an input needing two passes with every syntax on.

**Blocked by:** 13

**Status:** ready-for-agent

- [x] The pipeline is unified with remark and rehype, with `@quartz-community/remark-obsidian` pinned to an exact version in its strict preset.
- [x] The engine's own handlers carry wikilinks (target id, alias, heading), frontmatter and the two fence comments through HTML and back as data attributes.
- [x] A function reports every construct outside the closed feature list with its line and column, as an allow-list of node types walked over the engine's own tree. No second markdown parser is used.
- [x] For notes that pass that check, markdown to HTML to markdown reaches a fixed point after one normalising pass, and frontmatter values, tree shape and link targets are unchanged.
- [x] The property is tested with `fast-check`, called from plain Vitest tests, over generated notes: frontmatter, a generated block and a free body within the feature list. It runs under the exact options the engine ships.
- [x] The parse and the feature-list check never crash on the `obsidian-help` vault.
- [x] If the one-pass property does not hold under one configuration, the fallback is taken (a lint-only configuration of the same parser, with the serialiser's configuration narrowed) and recorded as an ADR in the Agentic OS repo.
- [x] The outcome, one configuration or the fallback, is recorded here under a `## Comments` heading.

## Comments

**2026-12-02, outcome: one configuration. The fallback is not taken.**

The work is on branch `ticket-14` of the Agentic OS repo (eight commits, not merged or pushed). The decision is recorded there as `docs/adr/0001-one-parse-configuration-serves-lint-rendering-and-serialising.md`.

One parse configuration serves the feature-list check, the rendering and the serialiser: `remark-parse` 11.0.0 and `remark-gfm` 4.0.1 with `@quartz-community/remark-obsidian` 2.2.6, `preset: "strict"`, `escapedLineBreaks: true`, every Obsidian syntax on. For a note the check passes, markdown to HTML to markdown reaches a fixed point after one pass, stays within the feature list, and keeps its frontmatter values, tree shape and link targets.

**It did not hold as first built.** The property test found eleven faults in notes the check passed at the time: eight were fixed in the pipeline and three by a new rule in the check. None needed a second parse configuration:

- Three serialiser settings: `bullet: '-'`; `resourceLink: true` (a link is always `[text](address)`, because `<#@a>` came back as plain text); and one extra `unsafe` rule that escapes a `#` in running text whenever something follows it. The last one covers a fault in the plugin: `***_#*a***` was written `\_#_a_` and read back as a tag, so the note changed meaning on the second pass. Not reported upstream yet.
- Three more things are carried through HTML as data attributes: a link address HTML would encode (`data-link-address`), a code span's exact text (`data-code-span`) and the words after a code block's language (`data-code-meta`). List looseness and a code block's blank lines are read back exactly.
- The serialiser calls only `stringify`. The plugin's tree passes read the markdown source by position and merged two code blocks when they ran on a tree that came from HTML.
- The check gained five rules beyond the node-type allow-list, the first three found by the property and the last two added by reasoning, each for something that would not come back: a table row wider than its header; a wikilink inside a link; a wikilink that leads nowhere or whose target, heading or alias holds `[`, `]`, `|`, a backslash or white space at an edge; a fence comment that is not a block of its own; a task box holding anything but a space or an `x`. A reference-style link is also rejected, by the allow-list itself.

**The fallback was measured, and it is worse.** With the serialiser's parse narrowed (tags, highlights, comments, math, inline footnotes and callouts off) the plugin stops escaping `$` and `#`, so the serialiser writes text the lint configuration reads as math or a tag. Over 19,059 lint-clean bodies of hostile punctuation (seed 20261202), 10 left the feature list or changed meaning after one pass; `$$` alone is one. The one configuration had none on the same bodies.

**What was run** (Node 22.23.5):

- `tests/round-trip.property.test.ts`, `fast-check` 4.11.0 called from plain Vitest tests, through the public translate functions. Three properties: generated notes (frontmatter for each note type, a generated block, a free body within the feature list, hostile punctuation in the text); bodies of nothing but hostile punctuation; and "never throws". The suite runs 400, 3,000 and 1,000 runs with a fixed seed. Run by hand after the last fix, all passed: 20,000 runs of each with seed 20261202, 12,000 with seed 99 and 6,000 with seed 5.
- The faults stay in that file as worked examples. Removing a fix turns its example red (checked for five of the fixes).
- `tests/obsidian-help-corpus.test.ts` over `obsidianmd/obsidian-help` at commit `dfcde45`, 6,566 notes: no crash in the parse, the check or the translation. 1,766 of those notes pass the check, and the round-trip property held on all 1,766 (a one-off script, not a test). The vault is read from `AGENTIC_OS_OBSIDIAN_HELP_DIR`; the tests are skipped when it is unset, so CI skips them.
- `npm run typecheck` passes. The full `npm test` passes: 103 tests, with the 3 corpus tests skipped because the variable is unset.

**Limits, stated plainly.**

- The property is evidence from generated input, not a proof over all notes. A new counterexample is possible; the fixed seed means the suite will not find one by luck, so run it deeper before a dependency upgrade (the README gives the command).
- "Meaning" is what `readMeaning` compares. It tells the start fence comment from the end one, so a translation that swapped them would fail the property. A run of white space in running text counts as one space, a line ending in a code span as a space, neighbouring emphasis as one stretch, and looseness counts only where an item holds a paragraph. HTML cannot tell those apart.
- The frontmatter generator is written by hand from the spec's key table. The zod schemas do not exist yet (ticket 15), so it is not drawn from them.
- The spec's other half of this seam, `test.each` over every note of a vault generated from the real snapshot, is not here: there is no vault until tickets 15 and 16.
- The non-breaking space of ticket 12 survives: frontmatter crosses HTML byte for byte, and a test holds a list item that starts with U+00A0. Catching it is still for lint or `normalise`.

**After review (two fixes, test first).**

- A rendered link gets an `href` only when its address is `http`, `https`, `mailto` or has no scheme. Any other address, `javascript:` and `data:` among them, is carried in `data-link-address` and is not followed, so a note that passes the check cannot put a link that runs script into the HTML Jarvis renders. The check itself is unchanged: such a link is still allowed in markdown and still round-trips, and the property's generated notes now include one.
- `readMeaning` labelled both fence comments plain `html`, so the property could not catch them being swapped. They are now `html start` and `html end`.

**For the owner to decide.**

1. Whether the five extra check rules stand, and whether the check should also reject a link whose address is not followed (today it is only kept out of `href`). They narrow what a partner may write beyond the spec's list. No tool, cluster or need name in the current snapshot (842 tools) holds `[`, `]`, `|` or a backslash, so no generated alias is affected today.
2. Whether the normal form may escape as it now does: `#12` is written `\#12`, and `<https://example.org>` becomes `[https://example.org](https://example.org)`.
3. Whether the seventh criterion is read as met. The fallback's condition did not arise once the faults were closed, so it was not taken; an ADR was written anyway.
4. Whether CI should clone `obsidian-help` and run the corpus tests (about 150 seconds), or whether a run by hand before an upgrade is enough.
5. Ticket 15 was built in parallel and may also have numbered an ADR 0001; one of them needs renumbering at merge.
