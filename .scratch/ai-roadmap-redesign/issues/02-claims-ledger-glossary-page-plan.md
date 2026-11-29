# 02: Claims ledger, glossary and confirmed page plan

**What to build:** The researcher agent's hand-over. After this ticket a designer agent can build any page of the set without opening a source: every finding it may draw is a row in the claims ledger, every term has one name in the feature glossary, and the page plan says what each page shows.

Read all nine sources in this feature's folder (the two transcripts, Project Iceberg, the Digital Planet report, the two OECD studies, the balance image, the sustainable zone fragment) and, for the planning act only, the AI 2027 roadmap page and its verbatim source file. Record each claim with its grade (measured, modelled, conceptual, commentary), its place in the source and what its measure leaves out. Link claims that overlap across sources, so that cross-references on the pages come from data. The transcripts are machine transcriptions: grade their claims as commentary, and correct a product or company name only where the intended name is certain.

If the reading does not fit one context window, give the sources to sub-agents and keep the linking and the page plan in one place.

**Blocked by:** 01 (the ledger's row format).

**Status:** ready-for-agent

- [x] The ledger holds rows for every source, each with a source, a place in the source (page, figure, table or timestamp region) and one of the four grades
- [x] Rows record what a measure leaves out (for example: the Iceberg Index measures technical exposure, not displacement; the jobs risk index leaves out new job creation; the work-organisation study measures exposure, not adoption)
- [x] Overlapping findings are linked through related claim ids, and questions no source answers and points where sources disagree are recorded for the gap page
- [x] For each source figure a page may reuse, the ledger says whether its values can be recovered (redraw) or not (crop), and records the result of the report's licence check
- [x] Nothing from the AI 2027 roadmap is copied; a claim taken from it has a ledger row like any other
- [x] A feature glossary exists in this folder and fixes at least the terms listed in the spec, with avoid lists; exposure and vulnerability are never used for each other; the repo's root glossary is unchanged
- [x] The page plan names each page's act, headline (a finding, not a topic), central drawing, diagram-design type, grade and claim ids; it has 15 to 40 pages, drops no act, and any move, merge or split against the spec's starting plan is explained
- [x] The check command validates the ledger (no row without source, place and grade; no page named that the plan lacks) and passes on it

## Done

- The ledger is `ledger.json`: 11 sources, 336 rows, 36 figures marked redraw or crop, and 20 gaps (11 unanswered questions, 7 disagreements, 2 limits). The two transcripts and the AI 2027 rows are graded commentary. The transcripts have no timestamps, so their place is a position in the transcript plus a short quote that finds it. The glossary is `GLOSSARY.md` (108 avoided words); the root glossary is unchanged. The page plan is `page-plan.json`: 26 pages, with every change against the spec's starting plan given in `changes` and in each page's `change`.
- The ledger check is measurement 0 of `npm run check`; `npm run check:ledger` runs it alone. On top of the ticket's rules it fails:
  - a crop of a figure whose values can be recovered;
  - a crop placed on a page when the source's licence check (`cropAllowed`) does not allow it;
  - an AI 2027 row on a page outside the planning act;
  - a built page whose number, id or act the plan does not give.

  Measurement 8 now also matches the plural of an avoided word.
- Page 10 of ticket 01 is now page 12, `tasks-have-moved`; its drawing and export were renamed to match.
- Licences: the two OECD papers are CC BY 4.0, so redraws and crops are allowed with attribution and the adaptation notice. Iceberg, Digital Planet, the image and the fragment state no licence, so a crop needs permission. Every figure a page plans to reuse from those four is marked redraw.
- Open for the owner:
  - Digital Planet's print gives no pay per occupation, so the pay-against-vulnerability drawing needs its data download.
  - The spec's "38% of workers in the least exposed jobs" is a vulnerability finding in the source ("AI-proof"), not an exposure finding.
