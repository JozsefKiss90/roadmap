# Outside search for the five gaps

Research for [ticket 10](../issues/10-outside-search-for-the-five-gaps.md). Date: 2026-12-01.

**How the evidence was gathered.** Registry facts come from `npm view <pkg> version license engines time repository`. Repository facts (licence, last commit on the default branch, archived flag) come from the GitHub API (`repos/<owner>/<repo>` and `repos/<owner>/<repo>/commits?per_page=1`). Behaviour was checked by running small scripts on Node 22.23.5 and npm 10.9.9 in a throwaway directory outside the repo. Each claim below is marked **[ran]** (I ran it and report the output), **[source]** (read in the package's source, docs or licence file) or **[registry]** (npm or GitHub metadata only).

**The eligibility rule, as ticket 09 words it:** "A tool is eligible if it has a permissive licence (no GPL or AGPL), a commit in the last 12 months, runs on Linux and Node 22, fits the settled stack, and does not need a service that acts or writes on its own." "A commit in the last 12 months" is measured from 2026-12-01, so the cutoff is 2025-12-01. The matrix-row test: "A chosen tool that is missing from the matrix gets a row only if a partner would ask 'is it implemented and healthy?' about it on its own. A package that only exists inside another one is recorded in this ticket and in the new repo's `package.json`."

## Short answer

| Gap | Recommended choice | Licence | Last release | Earns a matrix row? |
|---|---|---|---|---|
| 1. Obsidian syntax in remark | `@quartz-community/remark-obsidian` for markdown ↔ mdast. Our own handlers stay for mdast ↔ hast (HTML). | MIT | 2.2.6, 2026-11-27 | No. It lives inside the unified pipeline, which already has one row (`unified`). Record it in the ticket and `package.json`. |
| 2. Frontmatter that keeps its bytes | `yaml` (eemeli): find the node with `parseDocument`, then splice by its `range`; or edit through the CST. Not `Document.toString()`. | ISC | 2.9.1, 2026-09-11 | Yes, by the reading that gave `zod` a row: a direct dependency with its own job. This is a judgement; see section 2. |
| 3. Property testing | `fast-check` core, called from plain Vitest tests. `@fast-check/vitest` only as a pinned 0.3.0, or after Vitest moves to 4.1 or later. | MIT | 4.11.0, 2026-11-21 | Yes for `fast-check` (a test tool a partner can ask about on its own). No for `@fast-check/vitest` (exists only inside it). |
| 4. Accessibility checking | Under the rule as written: Siteimprove Alfa (`@siteimprove/alfa-playwright` + `@siteimprove/alfa-test-utils`) under Playwright. `axe-core` is **MPL-2.0, which is not a permissive licence**; it needs an explicit exception to be chosen. | MIT (Alfa); MPL-2.0 (axe-core) | Alfa 0.84.4, 2026-11-17; axe-core 4.14.1, 2026-11-16 | Yes, one row for the checker that is chosen. |
| 5. Markdown lint | No existing lint ships a closed-list rule. The vault lint covers it alone: about 15 lines that walk the Markdown Engine's own tree with `unist-util-visit`. | MIT (`unist-util-visit`) | 5.2.0, 2026-10-24 | No. No new tool is chosen; `unist-util-visit` is already inside the unified pipeline. |

Three things contradict what the tickets assume. They are listed in [Contradictions](#contradictions-with-the-tickets) at the end.

---

## 1. Obsidian syntax in remark

### Recommendation

Use **`@quartz-community/remark-obsidian`** (MIT) for the markdown ↔ mdast direction, with `preset: "strict"`, `escapedLineBreaks: true`, and every syntax the vault does not allow switched off. Keep writing our own handlers for mdast ↔ hast, because nothing surveyed carries Obsidian nodes through HTML and back.

So the answer to "plugin or our own handlers" is: a plugin exists for one half. The half that ticket 01 called "pipeline D" (wikilinks carried through HTML as data attributes) is still ours.

Facts:

- Licence MIT: `LICENSE` file in the 2.2.6 tarball ("MIT License, Copyright (c) 2026 Quartz Community") **[source]** and GitHub API `license.spdx_id` **[registry]**. A second file, `LICENSE-THIRD-PARTY.md`, covers code ported from `obsidian-footnotes`, also MIT **[source]**. ([repo](https://github.com/quartz-community/remark-obsidian), [LICENSE](https://github.com/quartz-community/remark-obsidian/blob/main/LICENSE), [LICENSE-THIRD-PARTY.md](https://github.com/quartz-community/remark-obsidian/blob/main/LICENSE-THIRD-PARTY.md))
- Latest release 2.2.6, published 2026-11-27; first published 2026-07-22 **[registry]** ([npm](https://www.npmjs.com/package/@quartz-community/remark-obsidian)).
- Last commit on `main`: 2026-11-27 **[registry]**.
- `engines.node`: `>=22`. Peer dependency: `mdast-util-to-markdown ^2.2.0` **[source]** ([package.json](https://github.com/quartz-community/remark-obsidian/blob/main/package.json)).
- It ships to-markdown handlers, one file per node: `wikilink-to-markdown.ts`, `callout-to-markdown.ts`, `highlight-to-markdown.ts`, `tag-to-markdown.ts`, `comment-to-markdown.ts` and others **[source]** ([src/lib/mdast](https://github.com/quartz-community/remark-obsidian/tree/main/src/lib/mdast)). The README says the node types are written back by `remark-stringify`: "`remark-stringify` writes every one of them back" **[source]** ([README](https://github.com/quartz-community/remark-obsidian#readme)).
- It is the parser Quartz 5 uses: `jackyzha0/quartz` (default branch `v5`) depends on `@quartz-community/obsidian-flavored-markdown ^2.5.4`, which depends on `@quartz-community/remark-obsidian ^2.2.4` **[source]** ([quartz package.json](https://github.com/jackyzha0/quartz/blob/v5/package.json)).

Against ticket 09's rule: permissive licence, yes (MIT). Commit in the last 12 months, yes. Linux and Node 22, yes **[ran]**. Fits the stack, yes (a unified 11 plugin). Acts on its own, no. **It passes every clause.**

### What was tried

One test note, run through `remark-parse` 11 + `remark-frontmatter` 5 + `remark-gfm` 4 + the candidate + `remark-stringify` 11 (`bullet: '-'`), twice. The note held: frontmatter; `[[7A|Autonomous research]]`, `[[7A#Notes]]`, `[[T7]]`; `![[diagram.png]]`; a table cell holding `[[7A\|Autonomous research]]` (the normal form ticket 05 sets for a table); a `> [!warning] Mind this` callout with a wikilink in its body; a task list item. For each candidate the script printed the node types, whether pass 2 equalled pass 1, and whether each construct came out as written. **[ran]**

| Candidate (version run) | Alias, heading and plain links kept | Embed kept | Alias in a table kept | Callout kept | Pass 2 = pass 1 |
|---|---|---|---|---|---|
| none (baseline) | no | no | no | no | yes |
| **`@quartz-community/remark-obsidian` 2.2.6, `strict` and `legacy`** | **yes** | **yes** | **yes** | **yes** | **yes** |
| `@moritzrs/remark-ofm` 0.0.1 | yes | yes | yes | yes | yes |
| `remark-wiki-link` 2.0.1 (`aliasDivider: '\|'`) | yes | no | no | no | no |
| `@flowershow/remark-wiki-link` 3.4.0 | yes | yes | no | no | no |
| `@flowershow/remark-wiki-link` 4.0.1 and 4.1.0 | import fails: `Cannot find module …/dist/index.js` | | | | |
| `@braindb/remark-wiki-link` 2.1.0 | yes | no | no | no | no |
| `@portaljs/remark-wiki-link` 1.2.0 | threw `Cannot read properties of undefined (reading 'data')` through both of its plugin exports | | | | |
| `remark-obsidian-callout` 1.5.1 | no | no | no | no | no |
| `@r4ai/remark-callout` 0.6.2 | no | no | no | no | yes |
| `remark-callouts` 2.0.0 | stringify threw ``Cannot handle unknown node `element` `` | | | | |
| `remark-obsidian-md` 3.2.0 | stringify threw ``Cannot handle unknown node `embed` `` | | | | |
| `@heavycircle/remark-obsidian` 2.1.0 | stringify threw ``Cannot handle unknown node `div` `` | | | | |

With the recommended plugin the only difference between the source and pass 1 was table padding, which is `remark-gfm`'s doing. **[ran]**

More checks on the recommended plugin, all **[ran]**:

- **Node shape.** `[[7A#Notes|alias]]` parses to `{type: "wikilink", path: "7A", heading: "Notes", alias: "alias", embedded: false}` with a `position` (offsets 2 to 20 in the test). An embed is the same node with `embedded: true`. A callout is `{type: "callout", calloutType: "warning", title, collapsed}` holding a `calloutTitle` child. The positions make the splice rule of ticket 01 usable on these nodes, and the node types let the vault lint tell an embed, a block link and a callout apart (section 5).
- **Frontmatter.** The plugin reads the leading `---` block as a `yaml` node on its own (`frontmatter` option, on by default), with the value kept verbatim and written back verbatim. `remark-frontmatter` is not needed beside it.
- **HTML direction is not covered.** Through plain `remark-rehype`, `A [[7A#Notes|alias]] and ![[d.png]].` became `<p>A alias and d.png.</p>` and the callout became nested `<div>`s; `rehype-remark` then returned plain text. The README says as much: rendering is "the renderer's job" and with plain `remark-rehype` the nodes "fall back to generic elements". The sibling package `@quartz-community/rehype-obsidian` renders to HTML only; its README names no way back to mdast **[source]**. Our own `remark-rehype` and `rehype-remark` handlers are still required.
- **Hard breaks.** With default options a hard break (`x\` then a line ending) is written back as a bare line ending. Under `strict` that drops the break. `escapedLineBreaks: true` writes it back as a trailing backslash. Ticket 05 forbids hard breaks anyway, but set the option so the serialiser never changes meaning silently.
- **Fixed point on generated input** (fast-check, 20,000 strings built from the characters `` ab [](|)!#>*_-`\=%^$~:1. `` and line endings, seed 7):

  | Options | Fixed point after one pass | After two passes |
  |---|---|---|
  | `strict`, everything on, `escapedLineBreaks` | **fails**: `_#-#a` → `\_\#-#a` → `\_\#-\#a` | holds |
  | `strict`, only wikilinks and callouts on, `escapedLineBreaks` | holds | holds |
  | `strict`, only wikilinks on, `escapedLineBreaks` | holds | holds |

  With tags, highlights, comments, math and inline footnotes on, the plugin's escaping needs a second pass on some inputs, so ticket 01's "fixed point after one normalising pass" does not hold for arbitrary text. With those features switched off (which ticket 05's feature list calls for anyway) it held over 20,000 strings. Stock remark without the plugin held over 5,000 strings from the same alphabet.

### Candidates rejected

Cutoff for "a commit in the last 12 months" is 2025-12-01. Licence source is named in each row.

| Candidate | Licence | Latest release | Last commit (default branch) | Node engine | Ships to-markdown? | Why rejected |
|---|---|---|---|---|---|---|
| [`@moritzrs/remark-ofm`](https://www.npmjs.com/package/@moritzrs/remark-ofm) | MIT (`LICENSE.md` in tarball; GitHub API) | 0.0.1, 2024-11-02 | 2024-11-02 ([repo](https://github.com/MoritzRS/obsidian-ext)) | none declared | Yes **[ran]** | Fails the activity clause: one release, no commit since. It did pass every behaviour check, so it is the fallback to read if our own handlers are ever needed. |
| [`remark-wiki-link`](https://github.com/landakram/remark-wiki-link) | MIT (`LICENSE` in tarball; GitHub API) | 2.0.1, 2023-10-10 | 2023-10-10 | none | Yes, through `mdast-util-wiki-link` ([to-markdown.js](https://github.com/landakram/mdast-util-wiki-link/blob/master/src/to-markdown.js)) | Fails the activity clause. No embeds. Did not keep the escaped alias in a table **[ran]**. |
| [`mdast-util-wiki-link`](https://github.com/landakram/mdast-util-wiki-link) | MIT (registry only; no licence file in the tarball, GitHub API detects none) | 0.1.2, 2023-10-09 | 2023-10-09 | none | Yes **[source]** | Fails the activity clause. |
| [`micromark-extension-wiki-link`](https://github.com/landakram/micromark-extension-wiki-link) | MIT (registry only) | 0.0.4 (registry record last changed 2022-05-09) | 2021-01-21 | none | No, syntax only | Fails the activity clause. |
| [`@flowershow/remark-wiki-link`](https://www.npmjs.com/package/@flowershow/remark-wiki-link) | **Conflicting.** `package.json` says MIT; the `LICENSE` file inside the 4.0.1 and 4.1.0 tarballs is the GNU Affero GPL v3; the repo is AGPL-3.0 by the GitHub API; the 3.4.0 tarball has no licence file **[source]** | 4.1.0, 2026-11-19 | 2026-12-01 ([repo](https://github.com/flowershow/flowershow)) | none | Yes in 3.4.0 **[ran]** | Fails the licence clause: AGPL text ships in the package. Also, **4.0.0, 4.0.1 and 4.1.0 are all published without `dist/`** (registry `dist.fileCount` is 3 for each, against 8 for 3.4.0), so none of the 4.x line imports **[ran]**. The last version that loads is 3.4.0 (2026-02-18). |
| [`@portaljs/remark-wiki-link`](https://www.npmjs.com/package/@portaljs/remark-wiki-link) | MIT (registry; GitHub API for [datopian/portaljs](https://github.com/datopian/portaljs)) | 1.2.0, 2024-04-17 | 2026-10-27 (monorepo; whether this package was touched was not checked) | none | `toMarkdown` appears in `dist` **[source]** | Threw under unified 11 **[ran]**; not investigated further. Its own last release is from 2024. |
| [`@braindb/remark-wiki-link`](https://www.npmjs.com/package/@braindb/remark-wiki-link) | MIT (registry only; GitHub API detects none for [stereobooster/braindb](https://github.com/stereobooster/braindb)) | 2.1.0, 2024-05-13 | 2025-03-29 | none | Yes **[ran]** | Fails the activity clause. No embeds; table alias not kept. |
| [`remark-obsidian-callout`](https://github.com/escwxyz/remark-obsidian-callout) | Apache-2.0 (registry; GitHub API) | 1.5.1, 2024-10-30 | 2025-09-03; **repo archived** | none | No | Archived and past the cutoff. It rewrites the callout into `html` nodes, so the callout is gone after stringify **[ran]**. |
| [`@r4ai/remark-callout`](https://github.com/r4ai/remark-callout) | MIT (registry; GitHub API; no licence file in the tarball) | 0.6.2, 2024-09-26 | 2026-06-19 | `>=16` | No | Passes the rule's clauses but is one-way: `> [!warning] T` + `> body` came back as `> T`, `>`, `> > body` **[ran]**. |
| [`remark-callouts`](https://www.npmjs.com/package/remark-callouts) | MIT (registry) | 2.0.0, 2022-11-21 | not checked | none | No | Stringify threw on its `element` nodes **[ran]**; last release 2022. |
| [`remark-obsidian-md`](https://www.npmjs.com/package/remark-obsidian-md) | MIT (`LICENSE` in tarball; GitHub API detects none) | 3.2.0, 2026-11-09 | 2026-11-09 ([repo](https://github.com/adrianoaraujods/obsidian-md)) | `>=20` | No | Parser only: stringify threw on its `embed` node **[ran]**. |
| [`@heavycircle/remark-obsidian`](https://github.com/heavycircle/remark-obsidian) | MIT (`LICENSE` in tarball; GitHub API) | 2.1.0, 2026-11-17 | 2026-11-17 | `>=20` | No | Parser only: stringify threw on its `div` node **[ran]**. |
| [`rehype-callouts`](https://www.npmjs.com/package/rehype-callouts) | MIT (registry) | 2.2.0 (registry record last changed 2026-06-15) | not checked | `>=18` | No | Works on HTML only; no markdown side **[source]**. |
| [`remark-obsidian`](https://github.com/johackim/remark-obsidian) | GPL-3.0 (registry; GitHub API) | 1.15.0, 2026-10-15 | 2026-10-15 | — | — | Fails the licence clause, as ticket 01 found. |
| `remark-wikirefs`, `mdast-util-wikirefs`, `micromark-extension-wikirefs` | GPL-3.0 (registry) | 2026-08-21 | not checked | — | — | Fail the licence clause. |
| Quartz's own transformer, [`quartz/plugins/transformers/ofm.ts` on branch `v4`](https://github.com/jackyzha0/quartz/blob/v4/quartz/plugins/transformers/ofm.ts) | MIT (GitHub API) | not an npm package | `v4`: 2026-04-20 | — | No | Regular expressions over the text and mdast → hast only; no to-markdown code in the file **[source]**. On `v5` it is gone, replaced by the `@quartz-community` packages. |

### Open doubts

- The package is young: first published 2026-07-22, 6 stars, one main author (178 of about 200 commits by one contributor) **[registry]**. Pin the exact version and let the fixed-point test (section 3) guard every upgrade.
- The published bundle is large: the README gives 519,667 bytes minified for the main entry, because the `legacy` preset bundles a port of remark-parse 8 **[source]**. `strict` uses micromark like `remark-parse`, but the main entry still carries both.
- Under `legacy` (the default) the plugin replaces the processor's parser, and other plugins' micromark extensions "are therefore not consulted" **[source]**. Use `strict`, where `remark-gfm` keeps working as usual. All my runs with `remark-gfm` passed under both presets, but I only tested tables and task lists.
- The one-pass fixed point failed with all features on (above). I did not test every option combination; the property test should run with the exact options the Markdown Engine ships.
- I tested wikilinks inside a table only in the escaped form `[[7A\|…]]`.

---

## 2. Frontmatter that keeps its bytes

### Recommendation

Use the **`yaml`** package (eemeli, ISC). Read the frontmatter with `parseDocument`, take the `range` of the node to change, and **splice the new text into the original string**. For a scalar, the CST route (`Parser` → `CST.setScalarValue` → `CST.stringify`) does the same job and picks the quoting for you. Never write the frontmatter back with `Document.toString()`, `gray-matter` or `js-yaml`: all three re-print it.

Facts for `yaml`:

- Licence ISC (registry; GitHub API) ([repo](https://github.com/eemeli/yaml)). ISC is a permissive licence.
- Latest release 2.9.1, 2026-09-11 (a `3.0.0-2` pre-release exists) **[registry]**. Last commit on `main`: 2026-09-23 **[registry]**.
- `engines.node`: `>= 14.6`. No dependencies **[registry]**.
- Rule: passes every clause.

What the docs say, **[source]**:

- The CST "retains every character of the input, including whitespace" ([docs: Working with CST Tokens](https://github.com/eemeli/yaml/blob/main/docs/07_parsing_yaml.md#working-with-cst-tokens)).
- `CST.setScalarValue(token, value, context?)`: "Best efforts are made to retain any comments previously associated with the `token`"; if `context.type` is not given, "the previous type of the `token` will be used" (same page).
- Each Document node carries `range?: [number, number, number]`, and comments and blank lines are held as `commentBefore`, `comment` and `spaceBefore` ([docs: Content Nodes](https://github.com/eemeli/yaml/blob/main/docs/05_content_nodes.md)).

### What was tried

One frontmatter block with a leading comment, an oddly spaced key (`id:   serena          # odd spacing kept?`), a double-quoted value, a flow list (`aliases: [Serena]`), a block list, a blank line, a trailing comment, a single-quoted value and a date. The edit: `status: catalogued` → `implemented`. A method passes only if the output equals the source with that one word changed. Versions: `yaml` 2.9.1, `gray-matter` 4.0.3 (which brings `js-yaml` 3.15.2), `js-yaml` 5.5.0, `yawn-yaml` 3.0.0. **[ran]**

| Method | Only the edited scalar changed? | What it changed besides |
|---|---|---|
| `yaml`: `Parser` (CST) + `CST.setScalarValue` + `CST.stringify` | **yes** | nothing |
| `yaml`: `parseDocument`, node `range`, string splice | **yes** | nothing |
| `yaml`: `parseDocument` + `doc.set` + `doc.toString()` | no | `id:   serena          #` → `id: serena #`; `[Serena]` → `[ Serena ]`; spaces before the trailing comment collapsed; CRLF became LF |
| `yawn-yaml` | no | the same three changes (it is built on `yaml`'s Document) |
| `gray-matter`: parse + `matter.stringify` | no | both comments and the blank line gone; `"Serena"` → `Serena`; `[Serena]` → block list; **`moved_on: 2026-11-25` → `2026-11-25T00:00:00.000Z`** |
| `js-yaml` 5: `load` + `dump` | no | both comments and the blank line gone; quotes dropped from `name` and `evidence`; flow list → block list; `moved_on` gained quotes |

What each keeps, from those runs **[ran]** and the sources named:

| | Comments | Key order | Quoting style | Blank lines | Spacing inside a line | Flow or block style | Line endings (CRLF) |
|---|---|---|---|---|---|---|---|
| `yaml` CST | kept | kept | kept | kept | kept | kept | kept |
| `yaml` Document + own splice by `range` | kept | kept | kept | kept | kept | kept | kept |
| `yaml` `Document.toString()` | kept | kept | kept | kept | **lost** | kept, but re-padded (`[ Serena ]`) | **lost** (LF written) |
| `yawn-yaml` | kept | kept | kept | kept | **lost** | re-padded | not tested |
| `gray-matter` | **lost** | kept | **lost** | **lost** | lost | **lost** | not tested |
| `js-yaml` | **lost** | kept | **lost** | **lost** | lost | **lost** | not tested |

Further checks on `yaml`, all **[ran]**:

- A parse with no edit: `CST.stringify` returned the identical string; `Document.toString()` did not.
- CRLF input: the CST edit and the range splice both kept every `\r\n`.
- `CST.setScalarValue` kept the quote style: `"Serena"` → `"Serena MCP"`, `'path:…'` → `'url:https://example.org/x'`. Given a plain scalar and a value that needs quoting (`yes: no #x`), it wrote `"yes: no #x"` and left the trailing comment in place.
- Structural edits by splice: appending `\n  - N21` at `range[1]` of the last list item, and appending a `moved_by: …` line at `range[1]` of the top-level map, both produced valid YAML and touched no other byte.
- Duplicate keys: `parseDocument('a: 1\na: 2\n')` reports a `DUPLICATE_KEY` error, useful for the lint.
- `LineCounter` turns an offset into a line and column for a finding.
- Whole file: the mdast `yaml` node gives the frontmatter's offsets inside the note, `parseDocument(node.value)` gives the scalar's offsets inside the frontmatter, and one splice at the sum changed only that scalar in the full note.

### Candidates rejected

| Candidate | Licence | Latest release | Last commit | Node engine | Rule | Why rejected |
|---|---|---|---|---|---|---|
| [`gray-matter`](https://github.com/jonschlinkert/gray-matter) | MIT (registry; GitHub API) | 4.0.3, 2021-04-24 | 2025-06-14 | `>=6.0` | **Fails the activity clause** | Its writer is `js-yaml`'s `safeDump` over a plain object: `engine.stringify(data, options)` in [lib/stringify.js](https://github.com/jonschlinkert/gray-matter/blob/master/lib/stringify.js), with the engine defined in [lib/engines.js](https://github.com/jonschlinkert/gray-matter/blob/master/lib/engines.js) **[source]**. It keeps nothing but the data, and it turned a date into a timestamp **[ran]**. It pins `js-yaml ^3.13.1`. |
| [`js-yaml`](https://github.com/nodeca/js-yaml) | MIT (registry; GitHub API) | 5.5.0, 2026-10-15 | 2026-10-27 | none | passes | `load` returns plain data and `dump` re-prints it; comments, blank lines and quoting are lost **[ran]**. Fine as a reader, not as a writer. |
| [`yawn-yaml`](https://github.com/mohsen1/yawn-yaml) | MIT (registry; GitHub API) | 3.0.0, 2026-01-16 | 2026-11-15 | none | passes | Keeps comments but re-prints spacing, the same as `yaml`'s Document, which it depends on (`yaml ^2.8.2`) **[ran]**. Adds nothing over `yaml`. |
| `remark-frontmatter` + `yaml` | MIT + ISC | `remark-frontmatter` 5.0.0 (registry record last changed 2023-11-20) | 2023-10-02 | none | **`remark-frontmatter` fails the activity clause on its own** | It only splits the block off as a `yaml` node with its text and position; it does no YAML work. The recommended Obsidian plugin does the same split (section 1), so it is not needed. |
| `yaml-diff-patch`, `enhanced-yaml`, `yaml-ast-parser` | MIT, MIT, Apache-2.0 (registry) | 2022 | not checked | — | fail the activity clause by their release dates; commits not checked | Not examined further. |

### Open doubts

- Adding a first item to an empty list, removing a key, and changing a list from flow to block style were not tried. Each needs its own splice rule (where the line starts and ends, what indent to use). The generator owns key order and list style (ticket 05), so these rules belong to its normal form.
- The docs warn that with `setScalarValue` "all contents within a collection's `items` will be overwritten", so use it on scalars only **[source]**.
- `yaml` 3.0.0 is in pre-release. I tested 2.9.1 only.
- Ticket 05 still has an untested belief that Obsidian's Properties editor writes lists in block style. Nothing here tests it.

---

## 3. Property testing

### Recommendation

**`fast-check`** (MIT), imported directly into ordinary Vitest tests with `fc.assert(fc.property(…))`. The "every note" half of the fixed-point test needs no library at all: it is `test.each` over the vault's files. `fast-check` adds the other half, generated notes, which is where the real faults showed up (section 1).

The ticket's guess is right about `fast-check`, with one catch about the connector:

- `fast-check` 4.11.0, published 2026-11-21; MIT (registry; GitHub API); `engines.node >=12.17.0`; last commit on `main` 2026-12-01 **[registry]** ([repo](https://github.com/dubzzz/fast-check)). It passes every clause of the rule.
- `@fast-check/vitest` 0.6.0 (2026-11-25, MIT, same repo) declares the peer dependency `vitest: ^4.1.0 || ^5.0.0` **[registry]**. FounderOS, whose stack the Agentic OS repo takes over, has `vitest ^2.1.1` in its `package.json` **[source]**. `npm install @fast-check/vitest@0.6.0` beside Vitest 2.1.9 stopped with `ERESOLVE` **[ran]**.
- The last connector release that accepts Vitest 2 is **0.3.0** (2026-03-08; peer `vitest ^1 || ^2 || ^3 || ^4`); 0.4.0 narrowed it to `^4.1.0` **[registry]**.

So: use `fast-check` core now. Add `@fast-check/vitest` only if `test.prop` reads better to the team, pinned at 0.3.0, or current once Vitest is 4.1 or later. The connector's own README describes it as something that "simplifies the integration of `fast-check` into Vitest"; it is a convenience **[source]** ([README](https://github.com/dubzzz/fast-check/blob/main/packages/vitest/README.md)).

### What was tried

Vitest 2.1.9, `fast-check` 4.11.0, `@fast-check/vitest` 0.3.0, with the remark pipeline of section 1. **[ran]**

- `test.each(files)` over a folder of notes, asserting `norm(norm(x)) === norm(x)`: 2 notes, passed.
- `fc.assert(fc.property(note, …), {numRuns: 300})` with a hand-built generator (words, wikilinks with and without alias, emphasis, code spans, headings, lists): passed in 0.7 s.
- The same property through `test.prop([note], {numRuns: 300})` from `@fast-check/vitest` 0.3.0: passed; the test name carries the seed (`with seed=-204137311`).
- `fc.string({unit: 'grapheme'})`, 500 runs, asserting the pipeline never throws and settles within two passes: passed.
- A harsher generator built from markdown punctuation found the failures reported in section 1 within 34 runs, and shrank them to five-character counterexamples. That is the case for generated input beside the vault's real notes.

### Alternatives

| Candidate | Licence | Latest release | Rule | Note |
|---|---|---|---|---|
| [`jsverify`](https://www.npmjs.com/package/jsverify) | MIT (registry) | 0.8.4 (registry record last changed 2023-09-27) | fails the activity clause by release date; commits not checked | Not tried. |
| [`testcheck`](https://www.npmjs.com/package/testcheck) | BSD-3-Clause (registry) | 1.0.0-rc.2 (registry record last changed 2022-06-27) | fails the activity clause by release date; commits not checked | Not tried. |
| [`@effect/vitest`](https://www.npmjs.com/package/@effect/vitest) | MIT (registry) | 4.1.7, 2026-11-27 | does not fit the stack: peers `effect ^4.1.7` and `vitest >=5 <6` | Brings the Effect runtime; not tried. |
| [`zod-fast-check`](https://www.npmjs.com/package/zod-fast-check) | MIT (registry) | 0.10.1 (registry record last changed 2023-09-13) | fails the activity clause; peers `fast-check <4` | Would have generated frontmatter from the zod schemas. Not usable with `fast-check` 4. |

### Open doubts

- A generator that produces whole realistic notes (frontmatter from the zod schema, a generated block, a free body) has to be written by hand; nothing current derives it from zod.
- I did not run `@fast-check/vitest` 0.6.0 against Vitest 4 or 5.

---

## 4. Accessibility checking

### The licence question first

`axe-core` is under the Mozilla Public License 2.0: the `LICENSE` file in the 4.14.1 tarball begins "Mozilla Public License, version 2.0", the header of `axe.min.js` says the same, and the registry and GitHub API agree **[source]** ([LICENSE](https://github.com/dequelabs/axe-core/blob/develop/LICENSE)).

**MPL-2.0 is not a permissive licence.** Mozilla's own FAQ calls it "a simple copyleft license" with "file-level" copyleft: changes to MPL-licensed files must be released under the MPL, while your own separate files may carry any licence **[source]** ([MPL 2.0 FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)).

Ticket 09's wording is "a permissive licence (no GPL or AGPL)". The two halves disagree about MPL: it is not GPL or AGPL, and it is not permissive. I read the first half as the rule and the bracket as its two most likely offenders, so **`axe-core` does not pass the licence clause as written.** In practice the risk is small: it would be a development dependency, used unchanged and never shipped inside Jarvis, and the FAQ's obligations bite only when modified MPL files are distributed. But that is an exception for the owner to grant, not something the rule already allows. If the exception is granted, `@axe-core/playwright` is the better-known tool and it ran cleanly.

Choosing an "MIT" wrapper does not avoid the question: `vitest-axe`, `jest-axe`, `@sa11y/vitest`, `@chialab/vitest-axe`, `lighthouse`, `pa11y` and `eslint-plugin-jsx-a11y` all depend on `axe-core` **[registry]**.

### Recommendation

Run the checker **under Playwright, not under Vitest with jsdom**. axe-core's README says: "There is limited support for JSDOM … Currently the `color-contrast` rule is known not to work with JSDOM" **[source]** ([README](https://github.com/dequelabs/axe-core#supported-browsers)), and the run below confirms it. Jarvis wears the Obelisk tokens and contrast is one of the checks that moves to the new repo, so a checker that cannot see contrast is the wrong one. Playwright is already on the "adopt now" list in ticket 09.

Under the rule as written, use **Siteimprove Alfa**: `@siteimprove/alfa-playwright` + `@siteimprove/alfa-test-utils`.

- Licence MIT for the integration packages and for `@siteimprove/alfa-rules` (each package's `package.json`; GitHub API for [Siteimprove/alfa](https://github.com/Siteimprove/alfa) and [Siteimprove/alfa-integrations](https://github.com/Siteimprove/alfa-integrations)).
- `@siteimprove/alfa-playwright` and `@siteimprove/alfa-test-utils` 0.84.4, published 2026-11-17; `@siteimprove/alfa-rules` 0.120.0 **[registry]**. Last commits: `alfa` 2026-12-01, `alfa-integrations` 2026-11-17 **[registry]**.
- `engines.node >=22.0.0`; peer `playwright ^1.59.1` **[source]**.
- Rule: passes every clause. `Audit.run` works locally; sending results to the Siteimprove Intelligence Platform is a separate call (`SIP.upload`) that this increment never makes **[source]** (README of `@siteimprove/alfa-test-utils`).

This checker comes **on top of** the hand-written accessibility check that moves from this repo (`framework-map/scripts/accessibility-check.mjs`: keyboard tasks, focus order, live region, names, contrast, control size). That script uses Playwright alone and no rule engine **[source]**. A rule engine adds the standard rule set; it does not replace the scripted tasks.

### What was tried

One page with three planted faults: an `<img>` with no `alt`, an empty `<button>`, and `#777` text on `#888`. Chromium from the local Playwright cache, Playwright 1.65.1. **[ran]**

| Checker | Runner | Found |
|---|---|---|
| `@axe-core/playwright` 4.14.1 (`AxeBuilder`, tags `wcag2a`, `wcag2aa`, `wcag21aa`) | Playwright | `button-name` (critical), `color-contrast` (serious), `image-alt` (critical): all three |
| `axe-core` 4.14.1, `axe.run(document.body)` | Vitest 2.1.9, jsdom 25 | `button-name`, `image-alt`. **`color-contrast` came back as "incomplete"**, with jsdom printing `Not implemented: HTMLCanvasElement.prototype.getContext` |
| `vitest-axe` 0.1.0 | Vitest 2.1.9, jsdom 25 | `button-name`, `image-alt`; no contrast |
| `@siteimprove/alfa-playwright` + `alfa-test-utils` 0.84.4 (`Playwright.toPage`, `Audit.run`) | Playwright | failed rules `sia-r2` (image name), `sia-r12` (button name), `sia-r69` (contrast), `sia-r66` (enhanced contrast), `sia-r73`, `sia-r87`: all three faults and more. The page made 0 network requests. |
| `accessibility-checker` 4.0.35 (`getCompliance(page, label)`) | Playwright | `img_alt_valid`, `input_label_exists`, `text_contrast_sufficient`: all three |

### Candidates rejected

| Candidate | Licence | Latest release | Last commit | Node engine | Why rejected |
|---|---|---|---|---|---|
| [`axe-core`](https://github.com/dequelabs/axe-core) | **MPL-2.0** (`LICENSE` file) | 4.14.1, 2026-11-16 | 2026-11-23 (`develop`) | `>=4` | Fails the licence clause as written (above). Passes every other clause. |
| [`@axe-core/playwright`](https://github.com/dequelabs/axe-core-npm) | **MPL-2.0** (`LICENSE` file) | 4.14.1, 2026-11-24 | 2026-11-24 | `>=22.12.0` | Same licence. Otherwise the cleanest run. |
| [`vitest-axe`](https://github.com/chaance/vitest-axe) | MIT, but depends on `axe-core ^4.4.2` | 0.1.0, 2022-10-21 (pre-releases to 2025-01-22) | 2025-02-11 | none | Fails the activity clause; inherits the MPL question; cannot check contrast in jsdom **[ran]**. |
| [`jest-axe`](https://github.com/NickColley/jest-axe) | MIT, but pins `axe-core 4.12.1` | 11.0.0, 2026-07-26 | 2026-11-02 | `>=18` | Built for Jest; inherits the MPL question. Not tried. |
| [`@sa11y/vitest`](https://github.com/salesforce/sa11y) | BSD-3-Clause; built on axe-core | 8.4.0, 2026-11-18 | 2026-11-28 | `^20 \|\| ^22 \|\| ^24` | Inherits the MPL question. Not tried. |
| [`@chialab/vitest-axe`](https://www.npmjs.com/package/@chialab/vitest-axe) | MIT; peers `axe-core ^4` | 0.19.3, 2026-12-01 | not checked | `>=18` | Peers `vitest ^3 \|\| ^4 \|\| ^5`, which excludes Vitest 2; inherits the MPL question. Not tried. |
| [`accessibility-checker`](https://github.com/IBMa/equal-access) (IBM) | Apache-2.0 (registry; GitHub API) | 4.0.35, 2026-11-13 | 2026-11-13 (`main-4.x`) | none | Permissive, and it works **[ran]**. Rejected for what it brings: by default it loads its rule engine at run time from `https://cdn.jsdelivr.net/npm/accessibility-checker-engine` at `ruleArchive: "latest"` **[source]** (`lib/common/config/ACConstants.js`), so the rules are unpinned code fetched from the network; it depends on `puppeteer`, `chromedriver` and `@ibm/telemetry-js` **[source]**; and it wrote a `results/` folder into the working directory **[ran]**. Second choice if Alfa disappoints. |
| [`pa11y`](https://github.com/pa11y/pa11y) | LGPL-3.0-only (registry) | 10.0.0, 2026-08-28 | not checked | `^22.13.0 \|\| >=24` | Fails the licence clause (LGPL is copyleft); also built on axe-core. |
| [`lighthouse`](https://github.com/GoogleChrome/lighthouse) | Apache-2.0; pins `axe-core 4.14.0` | 13.6.0 (registry record last changed 2026-11-26) | not checked | `>=22.19` | Its accessibility audits are axe-core; inherits the MPL question. Not tried. |
| [`html-validate`](https://www.npmjs.com/package/html-validate) | MIT (registry) | 11.24.0, 2026-11-29 | not checked | `^22.22.0 \|\| >=24.8.0` | A static HTML validator, not a rendered-page checker; its Vitest matchers peer `vitest ^3.2 \|\| ^4 \|\| ^5`. Not tried. |

### Open doubts

- Alfa is below 1.0 (0.84.4), and a plain `npm install` of the two packages beside `playwright` stopped with an npm internal error (`Cannot read properties of null (reading 'edgesOut')`); it installed with `--legacy-peer-deps` **[ran]**. I did not find out whether that is an npm fault or a peer mismatch among the `@siteimprove/alfa-*` packages. Settle it before choosing.
- `@siteimprove/alfa-test-utils` depends on `axios`, `chalk` and `simple-git` for its upload and reporting features **[source]**. Nothing was sent in my run, but I did not read the code path to prove `Audit.run` makes no request from Node; I only saw that the page itself made none.
- I mapped Alfa's rule ids to the planted faults by their published numbers (R2, R12, R69); I did not look up R73 and R87.
- Alfa's default `Audit.run` includes AAA rules (R66 fired). Which rules gate a pass in the design loop is still to choose.
- No checker was run against a real Jarvis page: there is none yet.
- Whether MPL-2.0 is acceptable is the owner's call. If it is, switch the recommendation to `@axe-core/playwright` and reword ticket 09's rule so that the next reader does not have to guess.

---

## 5. Markdown lint

### Recommendation

**The vault lint covers the closed feature list alone.** No existing lint has a rule that rejects every construct outside an allowed set, and the one place where all of ticket 05's constructs are visible as distinct node types is the Markdown Engine's own parse. A rule of about 15 lines over that tree does the whole job. `unified-lint-rule` can wrap it to produce positioned messages in remark-lint's format, but it is optional.

What the existing lints offer:

- **markdownlint** (MIT; 0.42.2, 2026-11-18; last commit 2026-11-18; `engines.node >=22`; passes every clause) ([repo](https://github.com/DavidAnson/markdownlint)). Its built-in rules each forbid one thing (the rule list in the [README](https://github.com/DavidAnson/markdownlint#rules--aliases) runs MD001 to MD060; the nearest is MD033 `no-inline-html` with `allowed_elements`). None is an allow-list of constructs **[source]**. A custom rule gets the micromark token tree and could reject token types outside a set ([doc/CustomRules.md](https://github.com/DavidAnson/markdownlint/blob/main/doc/CustomRules.md)) **[source]**. But markdownlint's parser is fixed: CommonMark plus GFM autolinks, footnotes, tables, directives and math ([lib/micromark-parse.mjs](https://github.com/DavidAnson/markdownlint/blob/main/lib/micromark-parse.mjs)) **[source]**. It has no token for a wikilink, an embed, a callout, a highlight or a tag: on the test note a custom rule saw none **[ran]**. Those would need regular expressions on raw text, a second, weaker reading of the same note.
- **remark-lint** (MIT; 10.0.1, 2025-01-27; last commit 2026-01-05; passes the rule) ([repo](https://github.com/remarkjs/remark-lint)). Its rules are single prohibitions too (`remark-lint-no-html` and the like); no allow-list rule ships **[registry]**. Its rule helper, `unified-lint-rule` 3.0.1, turns any function over the tree into a rule, and because it runs inside the same unified processor it sees the Obsidian plugin's nodes **[ran]**.

A second parser is the deciding point. Ticket 09 rejected `pandoc` and `prettier` because "the fixed point of ticket 01 holds only with one" serialiser. The same reasoning applies to reading: if markdownlint and the Markdown Engine disagree about what a line is, the lint passes notes the engine cannot round-trip. Linting the engine's own tree removes the disagreement.

### What was tried

A note holding one of everything ticket 05 forbids, and a rule that visits the tree from `remark-parse` + `remark-gfm` + `@quartz-community/remark-obsidian` (`strict`). Allowed node types: `root`, `yaml`, `heading`, `paragraph`, `text`, `emphasis`, `strong`, `list`, `listItem`, `table`, `tableRow`, `tableCell`, `inlineCode`, `code`, `link`, `wikilink`. Extra conditions: an `html` node passes only if it is one of the two fence comments; a `wikilink` fails if `embedded` is true or its `heading` holds `^`; a `code` block fails if its language is `dataview`, `dataviewjs` or `tasks`. Wrapped with `unified-lint-rule` and printed with `vfile-reporter`. **[ran]**

It reported, each with line and column: the block link, the embed, the callout, a plain block quote, raw HTML (`<div>`), the footnote reference and definition, the hard break, a highlight, a tag, inline math, a comment, an image, a thematic break and the `dataview` block: 16 messages. It passed the frontmatter, the heading, both allowed wikilinks, the task list and the two fence comments.

Being an allow-list, it also caught things ticket 05 does not name either way: block quotes, images, thematic breaks, strikethrough (`delete`), highlights, tags, math and comments. Ticket 05 lists what is allowed and what is "not allowed in this increment"; these fall in neither list. A closed list rejects them by default, which is the point of it, but the owner should confirm that block quotes and images are meant to be out.

For comparison, markdownlint 0.42.2 on the same note with MD033 and a token-collecting custom rule: MD033 reported the `<div>` only; the token tree had `blockQuote`, `htmlFlow`, `gfmFootnoteCall`, `gfmFootnoteDefinition`, `hardBreakEscape`, `mathText`, `image`, `thematicBreak` and `codeFenced`, and nothing for wikilinks, embeds, callouts, highlights, tags or comments. **[ran]**

### Candidates rejected

| Candidate | Licence | Latest release | Last commit | Node engine | Why rejected |
|---|---|---|---|---|---|
| [`markdownlint`](https://github.com/DavidAnson/markdownlint) / [`markdownlint-cli2`](https://github.com/DavidAnson/markdownlint-cli2) | MIT (registry; GitHub API) | 0.42.2, 2026-11-18 / 0.24.2, 2026-11-20 | 2026-11-18 / 2026-11-20 | `>=22` | No allow-list rule; its own parser cannot see Obsidian constructs **[ran]**; would be a second parser beside the engine. |
| [`remark-lint`](https://github.com/remarkjs/remark-lint) presets | MIT | 10.0.1, 2025-01-27 | 2026-01-05 | none | No allow-list rule ships. Only its helper `unified-lint-rule` is of use, and that is optional. |
| [`textlint`](https://github.com/textlint/textlint) | MIT | 16.1.4, 2026-11-30 | 2026-12-01 | `>=22.12.0` | A prose linter with its own markdown parser; same second-parser problem. Not tried. |
| [`rumdl`](https://www.npmjs.com/package/rumdl) | MIT in the registry; GitHub API reports no detectable licence | 0.3.10, 2026-11-29 | 2026-12-01 | `>=18` | A compiled linter with fixed rules; not tried, and the licence would need reading first. |

### Open doubts

- The node-type list above is my translation of ticket 05's feature list; it is not in the ticket. `strong` is included under "emphasis", and `image`, `blockquote`, `thematicBreak` and `delete` are excluded because the ticket does not list them. Confirm before it becomes the rule.
- "Flat YAML frontmatter" (no nested maps) is not a node-type question. It belongs to the zod schema, or to a check on the `yaml` Document from section 2.
- Detecting "Dataview and other plugin blocks" by a list of fence languages is a deny-list inside the allow-list. A closed list of allowed fence languages would be stricter. Inline Dataview (`` `= expr` ``) is an `inlineCode` node and passes unless checked by its text.
- The rule relies on the plugin's node names (`wikilink`, `callout`, `highlight`, `tag`, `comment`). Switching those features off in the plugin (section 1) turns the syntax into plain text, and then the lint would no longer see it. The lint's parse needs them **on**; the serialiser's fixed point is easier with them **off**. These two needs have to be reconciled: either one processor with everything on and the one-pass property re-tested on real notes, or a lint-only processor. Not resolved here.

---

## Contradictions with the tickets

1. **Ticket 01's research note says to "pin an earlier 4.0.x" of `@flowershow/remark-wiki-link`.** There is no working 4.0.x: 4.0.0, 4.0.1 and 4.1.0 are all published without `dist/`. And the tarballs of 4.0.1 and 4.1.0 carry an AGPL-3.0 `LICENSE` file while `package.json` says MIT, so the package fails the licence clause whatever version is pinned.
2. **Ticket 10 assumes `axe-core` is "the likely one".** It is MPL-2.0, which is file-level copyleft, not permissive. It fails ticket 09's rule as worded unless the owner grants an exception. Every common wrapper inherits this.
3. **Ticket 10 assumes `fast-check` plugs into Vitest as is.** `fast-check` does. The current `@fast-check/vitest` (0.6.0) requires Vitest 4.1 or later, and the FounderOS stack is on Vitest 2.
4. **Ticket 01 states a fixed point "after 1 pass" for the remark pipeline.** With the Obsidian plugin and all of its syntaxes on, generated input needed two passes in some cases. It held in one pass with only wikilinks and callouts on.
5. **Ticket 09 applies "a commit in the last 12 months" to every tool, and says licences and dates "were not re-checked against GitHub".** Checked package by package, several parts of the `unified` row are past the cutoff of 2025-12-01: `remark-frontmatter` (last commit 2023-10-02), `remark-gfm` (2025-02-10), `remark-rehype` (2025-04-02), `rehype-remark` (2025-04-02). `unified` itself (2026-10-03), `remark` (2026-09-27) and `mdast-util-to-markdown` (2026-11-27) are inside it. The row holds only if the pipeline is judged as one thing by its core repositories. `gray-matter`, named in ticket 10 as a contender, is also past the cutoff (2025-06-14).

## What could not be verified

- Whether `@portaljs/remark-wiki-link` can be made to run under unified 11 (it threw; not pursued).
- Last-commit dates for `remark-callouts`, `rehype-callouts`, the `wikirefs` packages, `jsverify`, `testcheck`, `pa11y`, `lighthouse`, `html-validate`, `@chialab/vitest-axe` and the three older YAML packages. Each was rejected on other grounds.
- The cause of the npm error when installing Alfa without `--legacy-peer-deps`, and that `Audit.run` makes no outbound request from Node.
- Any checker against a real Jarvis page, and any YAML or remark behaviour against a real vault: neither exists yet.
- `yaml` 3.x, Vitest 4 or 5, and `@fast-check/vitest` 0.6.0 were not run.

The scripts lived in a session scratch directory outside the repo and are not kept. Everything needed to repeat a run (packages, versions, inputs, options and the property under test) is stated in the section that reports it.

## Sources

Repositories and files:

- quartz-community/remark-obsidian: [repo](https://github.com/quartz-community/remark-obsidian), [README](https://github.com/quartz-community/remark-obsidian#readme), [LICENSE](https://github.com/quartz-community/remark-obsidian/blob/main/LICENSE), [LICENSE-THIRD-PARTY.md](https://github.com/quartz-community/remark-obsidian/blob/main/LICENSE-THIRD-PARTY.md), [src/lib/mdast](https://github.com/quartz-community/remark-obsidian/tree/main/src/lib/mdast), [package.json](https://github.com/quartz-community/remark-obsidian/blob/main/package.json)
- jackyzha0/quartz: [package.json on v5](https://github.com/jackyzha0/quartz/blob/v5/package.json), [ofm.ts on v4](https://github.com/jackyzha0/quartz/blob/v4/quartz/plugins/transformers/ofm.ts)
- [MoritzRS/obsidian-ext](https://github.com/MoritzRS/obsidian-ext), [landakram/remark-wiki-link](https://github.com/landakram/remark-wiki-link), [landakram/mdast-util-wiki-link](https://github.com/landakram/mdast-util-wiki-link) ([to-markdown.js](https://github.com/landakram/mdast-util-wiki-link/blob/master/src/to-markdown.js)), [landakram/micromark-extension-wiki-link](https://github.com/landakram/micromark-extension-wiki-link), [flowershow/flowershow](https://github.com/flowershow/flowershow) ([packages/remark-wiki-link](https://github.com/flowershow/flowershow/tree/main/packages/remark-wiki-link)), [datopian/portaljs](https://github.com/datopian/portaljs), [stereobooster/braindb](https://github.com/stereobooster/braindb), [escwxyz/remark-obsidian-callout](https://github.com/escwxyz/remark-obsidian-callout), [r4ai/remark-callout](https://github.com/r4ai/remark-callout), [adrianoaraujods/obsidian-md](https://github.com/adrianoaraujods/obsidian-md), [heavycircle/remark-obsidian](https://github.com/heavycircle/remark-obsidian), [johackim/remark-obsidian](https://github.com/johackim/remark-obsidian)
- eemeli/yaml: [repo](https://github.com/eemeli/yaml), [docs/07_parsing_yaml.md](https://github.com/eemeli/yaml/blob/main/docs/07_parsing_yaml.md), [docs/05_content_nodes.md](https://github.com/eemeli/yaml/blob/main/docs/05_content_nodes.md), [docs/04_documents.md](https://github.com/eemeli/yaml/blob/main/docs/04_documents.md)
- jonschlinkert/gray-matter: [lib/stringify.js](https://github.com/jonschlinkert/gray-matter/blob/master/lib/stringify.js), [lib/engines.js](https://github.com/jonschlinkert/gray-matter/blob/master/lib/engines.js)
- [nodeca/js-yaml](https://github.com/nodeca/js-yaml), [mohsen1/yawn-yaml](https://github.com/mohsen1/yawn-yaml), [remarkjs/remark-frontmatter](https://github.com/remarkjs/remark-frontmatter)
- dubzzz/fast-check: [repo](https://github.com/dubzzz/fast-check), [packages/vitest/README.md](https://github.com/dubzzz/fast-check/blob/main/packages/vitest/README.md)
- dequelabs: [axe-core](https://github.com/dequelabs/axe-core) ([LICENSE](https://github.com/dequelabs/axe-core/blob/develop/LICENSE), [README](https://github.com/dequelabs/axe-core#readme)), [axe-core-npm](https://github.com/dequelabs/axe-core-npm)
- Mozilla: [MPL 2.0 FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) (fetched 2026-12-01)
- [Siteimprove/alfa](https://github.com/Siteimprove/alfa), [Siteimprove/alfa-integrations](https://github.com/Siteimprove/alfa-integrations), [IBMa/equal-access](https://github.com/IBMa/equal-access), [chaance/vitest-axe](https://github.com/chaance/vitest-axe), [NickColley/jest-axe](https://github.com/NickColley/jest-axe), [salesforce/sa11y](https://github.com/salesforce/sa11y)
- DavidAnson/markdownlint: [README](https://github.com/DavidAnson/markdownlint#readme), [doc/CustomRules.md](https://github.com/DavidAnson/markdownlint/blob/main/doc/CustomRules.md), [lib/micromark-parse.mjs](https://github.com/DavidAnson/markdownlint/blob/main/lib/micromark-parse.mjs); [DavidAnson/markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2)
- [remarkjs/remark-lint](https://github.com/remarkjs/remark-lint), [remarkjs/remark](https://github.com/remarkjs/remark), [unifiedjs/unified](https://github.com/unifiedjs/unified), [syntax-tree/mdast-util-to-markdown](https://github.com/syntax-tree/mdast-util-to-markdown), [syntax-tree/unist-util-visit](https://github.com/syntax-tree/unist-util-visit), [remarkjs/remark-gfm](https://github.com/remarkjs/remark-gfm), [remarkjs/remark-rehype](https://github.com/remarkjs/remark-rehype), [rehypejs/rehype-remark](https://github.com/rehypejs/rehype-remark)

Registry records (npm, read 2026-12-01), one per package named above, at `https://www.npmjs.com/package/<name>`: version, licence, engines, peer dependencies, publish times and file counts.

Local files read: `~/Code/FounderOS/package.json` (Vitest version), `framework-map/scripts/accessibility-check.mjs` and `framework-map/package.json` in this repo (the existing accessibility check), and the package tarballs as installed (licence files, `package.json`, `dist`).
