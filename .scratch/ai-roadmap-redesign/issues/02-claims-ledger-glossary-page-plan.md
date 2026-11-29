# 02: Claims ledger, glossary and confirmed page plan

**What to build:** The researcher agent's hand-over. After this ticket a designer agent can build any page of the set without opening a source: every finding it may draw is a row in the claims ledger, every term has one name in the feature glossary, and the page plan says what each page shows.

Read all nine sources in this feature's folder (the two transcripts, Project Iceberg, the Digital Planet report, the two OECD studies, the balance image, the sustainable zone fragment) and, for the planning act only, the AI 2027 roadmap page and its verbatim source file. Record each claim with its grade (measured, modelled, conceptual, commentary), its place in the source and what its measure leaves out. Link claims that overlap across sources, so that cross-references on the pages come from data. The transcripts are machine transcriptions: grade their claims as commentary, and correct a product or company name only where the intended name is certain.

If the reading does not fit one context window, give the sources to sub-agents and keep the linking and the page plan in one place.

**Blocked by:** 01 (the ledger's row format).

**Status:** ready-for-agent

- [ ] The ledger holds rows for every source, each with a source, a place in the source (page, figure, table or timestamp region) and one of the four grades
- [ ] Rows record what a measure leaves out (for example: the Iceberg Index measures technical exposure, not displacement; the jobs risk index leaves out new job creation; the work-organisation study measures exposure, not adoption)
- [ ] Overlapping findings are linked through related claim ids, and questions no source answers and points where sources disagree are recorded for the gap page
- [ ] For each source figure a page may reuse, the ledger says whether its values can be recovered (redraw) or not (crop), and records the result of the report's licence check
- [ ] Nothing from the AI 2027 roadmap is copied; a claim taken from it has a ledger row like any other
- [ ] A feature glossary exists in this folder and fixes at least the terms listed in the spec, with avoid lists; exposure and vulnerability are never used for each other; the repo's root glossary is unchanged
- [ ] The page plan names each page's act, headline (a finding, not a topic), central drawing, diagram-design type, grade and claim ids; it has 15 to 40 pages, drops no act, and any move, merge or split against the spec's starting plan is explained
- [ ] The check command validates the ledger (no row without source, place and grade; no page named that the plan lacks) and passes on it
