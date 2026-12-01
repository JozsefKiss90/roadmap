# 09: Glossary drift list

**What to build:** A partner asks for glossary drift on an effort and gets two lists in the terminal: terms the effort's tickets and specs use that the glossary does not define, each with where it appears, and glossary terms the effort never uses. No page is drawn. See "Glossary drift" in the [scope pages spec](../spec.md).

The glossary's defined terms come from a plain read of the glossary. Candidate terms in the effort come from the per-effort graph, which a model built, so the result is a prompt for the domain-modeling skill and not a verdict. The output says so.

The spec marks this as one of the two least certain pages. If the graph's concept nodes turn out too noisy to list usefully, record what was tried in a comment and move the ticket to `needs-info` instead of shipping a list nobody trusts.

**Blocked by:** 01, 03, 05

**Status:** ready-for-agent

- [x] The glossary's defined terms are read by the helper, not by a model
- [x] Terms used in the effort and missing from the glossary are listed, each with the files and headings where it appears
- [x] Glossary terms the effort never uses are listed separately
- [x] A term that differs from a glossary term only by case or plural is not reported as missing
- [x] The output states that it is advisory and names the domain-modeling skill as the next step
- [x] Nothing is written to the glossary or to any tracker file
- [x] The list for the observability effort is read against the glossary and judged useful, or the ticket is moved to `needs-info` with the reason

## Comments

**Built.** The helper has a third command, `scope.mjs drift <effort> <graph.json> [--glossary <path>]`, in its own module. It prints JSON with an `advisory` sentence, `missing`, `coined`, `unused`, `set_aside` and `counts`, and writes nothing. The branch file `glossary-drift.md` tells the skill how to print the lists; the skill's table has the row. Fifteen tests run the command on the `trail` sample with a sample glossary and the saved graph.

**What is read by the program and what is not.**

- Glossary terms: every `**Term**:` line of `GLOSSARY.md`, with its section, and the aliases on its `_Avoid_` line (notes in brackets dropped).
- Where a term appears: a search of the effort's markdown, line by line, for the term's words in a row. Headings come from the packet.
- "Never uses": the same search finds no line. The graph is not asked, since a text search is the same on every run.
- Candidate terms: the graph's concept nodes whose file belongs to the effort. This is the only part a model produced. Concepts found in the glossary itself or in the ADRs are not candidates.

**Matching.** Two terms are the same when they have the same number of words and each pair of words is equal after lower-casing, or one is a plural of the other. A word is not cut down to a stem: each word is compared through the forms it may be a plural of (`-s`, `-es` after s, x, z, ch or sh, `-ies` for `-y`, `-ses` for `-sis`), so "Statuses" is "Status", "Use cases" is "Use case" and "analyses" is "Analysis", while "Note" is not "not". Other irregular plurals ("criteria") are not matched. A note in brackets after a concept's name is not part of the term.

**Filtering.** A concept is set aside, and still printed in `set_aside` with the reason, when it is a statement (a rationale node, a name with `:`, `=` or a comma, or more than six words) or is written like a package, file or command name (`@`, `/`, `.`, `_`, brackets, or one lower-case hyphenated word). A missing term the glossary lists under `_Avoid_` names the term to use instead.

**Accepted on the observability effort** (graph of 270 nodes, 87 glossary terms):

- 52 concepts in the effort: 13 listed as missing, 13 as coined, 26 set aside.
- The 13 missing are written in the effort as named. The ones in most files are real candidates for the glossary: "Decision class" (6 files, 11 headings, not defined), "Brain observatory", "Skills catalogue", "Closed markdown feature list", "Five node kinds", "Graph metrics", "Derived SQLite index". Product names remain among them ("Siteimprove Alfa", "yaml package", "markdownlint"), since nothing in the text tells a library from a term.
- The other 13 are names the model gave ("Normal form of a note", where the effort writes "normal form"; "Vault generator"; "Tool eligibility rule"). The helper prints them in their own list, `coined`, so `missing` holds only terms the effort writes.
- 27 glossary terms are unused: 24 of the Map section and the three scope-page terms. Checked by hand for "Plate" and "Wayfinding map": the effort writes neither.
- Judged useful as a prompt, with about half the first list worth a decision. It is not a verdict, and the output says so. The ticket stays as it is, not `needs-info`.

**Left as is.**

- A term broken across two lines is not found.
- Rationale nodes are all set aside, though a few name a term ("Splice rule", "The two guards").
- The skill's steps were not run end to end by a fresh agent; the command was run and its output read.

**After review (2026-12-01).** Three findings were reproduced and fixed, each with a test first:

- Plurals in `-es` and `-ses` were not matched ("Statuses", "Use cases", "analyses", "Caches" were printed as missing and their glossary terms as unused). Matching now goes through word forms, as above. The counts on the observability effort did not change: it has no such term.
- A concept with no label, a node that is no object, or a glossary path that is a folder ended in a stack trace. Each is now exit 2 with an error.
- Names the model coined were in `missing` with a flag. They are now a list of their own in the helper's output, not only in the skill's print step.

Not acted on: the helper still reads the graph file itself and not through the graph module of ticket 06, which keeps only nodes that have a file and drops the node type this command filters on.
