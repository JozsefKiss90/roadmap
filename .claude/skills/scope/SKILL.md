---
name: scope
description: Draw a scope page for one effort in the issue tracker - a disposable, grounded page such as its frontier map.
disable-model-invocation: true
argument-hint: "[scope page] [effort]"
---

# Scope

A **scope page** answers one question about one **effort**, from a **scope packet** a program reads off the tracker files. The terms are in `GLOSSARY.md`, section "Scope pages". Every fact on a page comes from the packet; you supply layout and wording, never facts.

The helper is `scripts/scope.mjs` in this skill's folder. Run it from the repository root.

## Scope pages

| Scope page | Question it answers | Branch |
|---|---|---|
| Frontier map | Where does this effort stand, and what can be picked up next? | [frontier-map.md](frontier-map.md) |

A scope page whose branch file asks for a graph of the effort gets it as [graph.md](graph.md) says: whether one exists, whether it is current, how to build one and how to ask it.

## Steps

1. **Choose.** Settle the scope page and the effort from the partner's words.
   - No effort named: run `node <skill>/scripts/scope.mjs read`, show the efforts it prints with their ticket counts and frontiers, and ask which one.
   - No scope page named: show the table above and ask which one.
   - Done when you hold one scope page and one effort name the helper accepts.
2. **Read.** Make the page's folder `.archify/<type>-<page>-<effort>-<YYYYMMDD-HHMMSS>/` (`<type>` is the Archify diagram type the branch file names; local time, chosen once) and save the packet in it: `node <skill>/scripts/scope.mjs read <effort> > <folder>/packet.json`. Exit code 2 means no packet: report the `error` it printed and stop. Done when `packet.json` holds a packet for the effort.
3. **Draw.** Read the branch file for the chosen scope page and write `<folder>/candidate.json` as it says, following Grounding below. Done when every element the branch file asks for is in the candidate and each one meets Grounding.
4. **Deliver.** Two stages, in this order. A page that has not passed both is not delivered and is not shown to the partner.
   1. **Check.** Run the helper's `check` as the branch file gives it. It compares the candidate with `packet.json` and prints findings.
      - Exit 1 is at least one fault: repair the candidate from the packet (never the packet, and never by dropping the element to silence the rule) and rerun `check`.
      - A finding of level `warning` does not stop the page, but the page must carry it: add its `message`, word for word, as an item of the "Drawn from" card, then rerun `check`. Done when every warning printed has `"displayed": true`.
      - Exit 2 is a request `check` could not answer: fix the command, not the candidate.
   2. **Finalize.** Run Archify's `finalize` as the branch file gives it. A non-zero exit is a page not delivered: repair the candidate under Archify's repair rules, then start again from `check`, since a repair can break grounding. If it reports `viewer/chrome-unavailable`, set `ARCHIFY_CHROME` to a Chromium binary (Playwright keeps one under `~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`) and rerun.

   Both stages share Archify's repair limit, counted per finding: two focused repairs, then one more after re-reading the packet or the contract the finding names. If it still stands, stop and report the finding to the partner with no page.
5. **Report.** Give the partner what the branch file's Report section asks for, then every file that was cited uncommitted.

The skill writes only inside `.archify/` and `.scope-graphs/`, which git ignores. Tracker files are read, never changed: claiming, resolving and triage belong to their own skills.

## Grounding

- **Facts come from the packet.** A ticket's number, title, type, status, blockers, state and the frontier are copied from `packet.json` as printed. Line ranges come from the packet's `header` and `headings`. What is wrong with the effort comes from the packet's `faults`, each with a `message` to copy; a page shows them and is drawn all the same.
- **Every primary element cites its source.** A node for a ticket cites the ticket's `file` with its `header` line range.
- **The page states what it was drawn from.** `meta.subtitle` reads `Effort <effort> · commit <first seven of commit> · <no uncommitted changes | uncommitted changes in the effort> · drawn <YYYY-MM-DD>`, the third part from the packet's `dirty`. Outside git the packet's `commit` is null: write `not in a git repository` for the second and third parts and treat every file as uncommitted.

### Uncommitted tracker files

Archify verifies a source against the bytes at the pinned commit, and refuses a candidate that carries `sources` unless it is given the repository root. So a file can be cited through Archify only when it is committed and unchanged. The packet's `uncommitted` list names the files of the effort that are not.

- **A cited file outside `uncommitted`:** the element carries `sources` (`path`, `line`, `end_line`), and Archify verifies them.
- **A cited file in `uncommitted`:** the element carries no `sources`. Its `explanation` ends with `Source: <path>:<line>-<end_line> (uncommitted)`, its `sublabel` begins with `uncommitted · `, and the "Drawn from" card lists the file.
- **At least one element has `sources`:** set `meta.repository` to the origin URL without credentials (`git remote get-url origin`) and the packet's `commit`, and pass `--repo-root .` to `finalize`. Use `"link_mode": "local-only"` when `git branch -r --contains <commit>` prints nothing, since a web link to an unpushed commit opens nothing.
- **No element has `sources`:** omit `meta.repository` and `--repo-root`.

A page of an effort with uncommitted files is still drawn.
