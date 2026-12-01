---
name: scope
description: Draw a scope page for one effort in the issue tracker - a disposable, grounded page such as its frontier map.
disable-model-invocation: true
argument-hint: "[scope page] [effort] [ticket number or concept]"
---

# Scope

A **scope page** answers one question about one **effort**, from a **scope packet** a program reads off the tracker files. The terms are in `GLOSSARY.md`, section "Scope pages". Every fact on a page comes from the packet; you supply layout and wording, never facts.

The helper is `scripts/scope.mjs` in this skill's folder. Run it from the repository root. In every command, `<skill>` is this skill's folder and `<archify>` is the Archify skill's folder (`~/.claude/skills/archify` when it is installed for the user).

## Scope pages

| Scope page | Question it answers | Branch |
|---|---|---|
| Frontier map | Where does this effort stand, and what can be picked up next? | [frontier-map.md](frontier-map.md) |
| Ticket scope page | What do I need in my head before working this ticket? | [ticket-scope.md](ticket-scope.md) |
| Blast radius | Where is this concept written, and what does the graph relate to it, to re-read before changing it? | [blast-radius.md](blast-radius.md) |
| Decision trace | How did this decision travel from a ticket's answer to the map and the specs? | [decision-trace.md](decision-trace.md) |
| Glossary drift | Which terms does this effort use that the glossary does not define, and which glossary terms does it never use? | [glossary-drift.md](glossary-drift.md) |
| Skill chain | Which skills hand work to which, and what does each read and write? (asks about the skills folder, not an effort: its packet is `read --skills`) | [skill-chain.md](skill-chain.md) |

A scope page whose branch file asks for a graph of the effort gets it as [graph.md](graph.md) says: whether one exists, whether it is current, how to build one and how to ask it.

## Steps

1. **Choose.** Settle the scope page and the effort from the partner's words.
   - No effort named: run `node <skill>/scripts/scope.mjs read`, show the efforts it prints with their ticket counts and frontiers, and ask which one.
   - No scope page named: show the table above and ask which one.
   - The page is about one thing in the effort (a ticket, a concept, a decision): its branch file says what to settle and how. A ticket is named by its number alone; when none was given, show the packet's tickets and ask.
   - Done when you hold one scope page, one effort name the helper accepts, and whatever else the branch file asks for.
2. **Read.** Make the page's folder `.archify/<type>-<page>-<effort>-<YYYYMMDD-HHMMSS>/` (`<type>` is the Archify diagram type the branch file names; a page about one ticket puts `-<number>` after the effort; local time, chosen once) and save the packet in it: `node <skill>/scripts/scope.mjs read <effort> > <folder>/packet.json`. Exit code 2 means no packet: report the `error` it printed and stop. Done when `packet.json` holds a packet for the effort.
3. **Draw.** Read the branch file for the chosen scope page and write `<folder>/candidate.json` as it says, following Grounding below. Done when every element the branch file asks for is in the candidate and each one meets Grounding.
4. **Deliver.** Two stages, in this order. A page that has not passed both is not delivered and is not shown to the partner.
   1. **Check.** Run the helper's `check` as the branch file gives it. It compares the candidate with `packet.json` and prints findings.
      - Exit 1 is at least one fault: repair the candidate from the packet (never the packet, and never by dropping the element to silence the rule) and rerun `check`.
      - A finding of level `warning` does not stop the page, but the page must carry it: add its `message`, word for word, as an item of the "Drawn from" card (on an explainer, of the "drawn-from" panel), then rerun `check`. Done when every warning printed has `"displayed": true`.
      - Exit 2 is a request `check` could not answer: fix the command, not the candidate.
   2. **Finalize.** Run Archify's `finalize` as the branch file gives it. A non-zero exit is a page not delivered: repair the candidate under Archify's repair rules, then start again from `check`, since a repair can break grounding. If it reports `viewer/chrome-unavailable`, set `ARCHIFY_CHROME` to a Chromium binary (Playwright keeps one under `~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`) and rerun.

   Both stages share Archify's repair limit, counted per finding: two focused repairs, then one more after re-reading the packet or the contract the finding names. If it still stands, stop and report the finding to the partner with no page.
5. **Report.** Give the partner what the branch file's Report section asks for, then every file that was cited uncommitted.

The skill writes only inside `.archify/` and `.scope-graphs/`, which git ignores. Tracker files are read, never changed: claiming, resolving and triage belong to their own skills.

## Grounding

- **Facts come from the packet.** A ticket's number, title, type, status, blockers, state and the frontier are copied from `packet.json` as printed. Line ranges come from the packet's `header` and `headings`. What is wrong with the effort comes from the packet's `faults`, each with a `message` to copy; a page shows them and is drawn all the same.
- **Every primary element cites its source.** A node for a ticket cites the ticket's `file` with its `header` line range.
- **The page states what it was drawn from.** `meta.subtitle` reads `Effort <effort> · commit <first seven of commit> · <no uncommitted changes | uncommitted changes in the effort> · drawn <YYYY-MM-DD>`, the third part from the packet's `dirty`. `check` compares the whole line, so write nothing else in it. An explainer has no subtitle: the same line goes in `answer.scope`. Outside git the packet's `commit` is null: write `not in a git repository` for the second and third parts and treat every file as uncommitted.

### Uncommitted tracker files

Archify verifies a source against the bytes at the pinned commit, and refuses a candidate that carries `sources` unless it is given the repository root. So a file can be cited through Archify only when it is committed and unchanged. The packet's `uncommitted` list names the files of the effort that are not. What follows from that differs by the kind of page, and this section is the one place that says so.

**On an explainer** every cited place is declared in the candidate's `sources` and cited the same way, committed or not: Archify shows a source it cannot verify as a plain reference. The "drawn-from" panel names each uncommitted file that is cited, and Archify shows the committed lines beside a citation, which for a changed file can differ from the working file.

**On a native diagram:**

- **A cited file outside `uncommitted`:** the element carries `sources` (`path`, `line`, `end_line`), and Archify verifies them.
- **A cited file in `uncommitted`:** the element carries no `sources`. Its `explanation` ends with `Source: <path>:<line>-<end_line> (uncommitted)`, its `sublabel` begins with `uncommitted · `, and the "Drawn from" card lists the file.
- **At least one element has `sources`:** set `meta.repository` to the origin URL without credentials (`git remote get-url origin`) and the packet's `commit`, and pass `--repo-root .` to `finalize`. Use `"link_mode": "local-only"` when `git branch -r --contains <commit>` prints nothing, since a web link to an unpushed commit opens nothing.
- **No element has `sources`:** omit `meta.repository` and `--repo-root`.

A page of an effort with uncommitted files is still drawn.

### Relations from the graph

A relation the packet cannot state is drawn only when the effort's graph holds it, and `check` is then given the graph as its third path. The graph's tag decides how:

| Tag | On the page |
|---|---|
| `EXTRACTED` | a plain relation |
| `INFERRED` | marked inferred, as below |
| `AMBIGUOUS` | left off; the page counts them in one note, word for word: `Ambiguous relations left off this page: <count>` |

**Inferred relations** look the same on every scope page:

- **Native diagram:** the edge's `label` begins with `inferred` (`inferred`, or `inferred: <two or three words>`) and its `variant` is `dashed`. The "How to read this" card gains the item "A dashed arrow labelled inferred is a relation the graph inferred, not one a file states".
- **Explainer:** inferred items are kept apart from linked and related ones, in a panel of their own with the id `inferred`, titled "What does the graph only infer?". The panel opens with a `callout` of level `note`: "The graph inferred these relations; no file states them. Check each against its source before relying on it." Each item begins with `Inferred · `.

The note for ambiguous relations goes in the "Drawn from" card of a diagram or the "drawn-from" panel of an explainer, as does a `graph/stale` warning, which `check` gives when the graph is older than any file it covers: the effort's files, the glossary or an ADR. A blocker the packet states is never labelled inferred. `check` maps an element to the graph through the file and lines it cites; an element that cites a ticket's header stands for the whole ticket file.
