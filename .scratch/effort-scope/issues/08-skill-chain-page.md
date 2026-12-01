# 08: Skill chain page

**What to build:** A partner asks for the skill chain and gets one Archify workflow diagram of the project's skills: which hand work to which, and which tracker files each reads and writes. See "Skill chain" in the [scope pages spec](../spec.md).

The helper's `read` gains a second input kind, a skills folder, and prints each skill's name and description, the other skills it names and the tracker paths it mentions. That is the grounded core of the diagram. A separate graph over the skills supplies further relations, under the same grounding rules as every other page.

The spec marks this page as one of the two least certain. If the plain read already gives a useful diagram, deliver that and note in a comment whether the graph added anything.

**Blocked by:** 04, 05

**Status:** ready-for-agent

- [x] `read` takes a skills folder and prints each skill's name, description, the skills it names and the tracker paths it mentions
- [x] A skill that names a skill which is not installed is reported as a fault
- [x] Tests run `read` on a small sample skills folder, including one broken reference
- [x] The diagram shows hand-offs between skills, each citing the line in the skill that names the other
- [x] Each skill is shown with the tracker files it reads and writes
- [x] Relations taken from the graph follow the inferred and ambiguous rules
- [x] The skill chain page for this project's skills passes `check` and `finalize`, and reads correctly against the skill files
- [x] A comment on this ticket records whether the graph added anything beyond the plain read

## Comments

**Built (2026-12-01), then corrected after review the same day.** `read --skills [<folder>]` prints a skills packet; `check --page skill-chain` holds a page to it; the branch file is `skill-chain.md` in the scope skill. Tests: `tests/skills.test.mjs` (20, on the sample folders `tests/skills/chain`, with one broken reference, and `tests/skills/odd`, with the forms that are easy to misread) and `tests/skill-chain.test.mjs` (32, on a saved packet, a passing candidate and a small saved graph of the sample skills).

**What "names a skill" means.** Four forms, outside code blocks (fenced or indented) and HTML comments, a skill's own name not counted:

- a slash command of an installed skill (`/tdd`, not part of a path);
- any quoted name in a sentence about the Skill tool (`Skill tool twice, for "grilling" and "domain-modeling"`). The sentence ends at a full stop before a capital, not inside `e.g.` or `v1.2`. The tool's parameters are not names: in `` `skill` set to "x" and `args` set to 'y' `` only x counts;
- "the `x` skill";
- a path to its file, `../x/SKILL.md` or `.claude/skills/x/SKILL.md` (chief-of-staff hands work on this way). A web link that ends the same way is not one.

Every form but the slash command can show a skill that is not installed, since `/clear` and `/tmp` look like a slash command. A bare word (`handoff`, `research`) names nothing. Only `SKILL.md` is read, not a skill's other files. A skill folder that is a symbolic link is read, and its file counts as uncommitted, since git does not look past the link. A naming is not always a hand-off: setup-matt-pocock-skills "names" triage where it asks whether the `triage` skill is installed.

**Tracker files, reads and writes.** A tracker file is `.scratch`, `GLOSSARY.md`, `docs/adr`, `docs/agents` (whole words: `.scratchpad` and `docs/adrs` are not), or the words "issue tracker". The last was added after review: wayfinder, triage and to-spec never write `.scratch`, they say "the issue tracker", which in this project is `.scratch/` by `docs/agents/issue-tracker.md`. The page shows it as a root of its own, "the issue tracker", and does not rewrite it to `.scratch/`.

`access` is `read` or `write` by the nearest such word before the path in its own sentence, else `mention`. A line that names another skill before the path (its slash command, or its name in backticks) is about that skill, so it is a `mention`: this removed the false "ask-matt reads and writes `GLOSSARY.md`" and "setup-matt-pocock-skills writes `.scratch/`". It stays a reading of one sentence. Known misses: a verb after the path ("If no `docs/adr/` exists, create it") reads as a mention, and a skill described by a bare, unquoted name is not seen as another skill.

**The page.** One node per skill of the chain (31 of this project's 56; the other 25 are counted in a card). A hand-off arrow cannot carry a source in Archify, so the skill it leaves states the naming line in its explanation and, when committed, cites it. `check` refuses an arrow the packet lacks, an arrow or a node drawn twice, a naming with no arrow and an unstated line; the explanation is read word for word (the description, then the hand-offs, then the tracker files, and nothing else), so a hand-off cannot be added in prose. Tracker files are one card, checked word for word, and not nodes: with four tracker nodes and their 18 arrows the first drawing failed Archify's readability gate. A second card that passes for the tracker card or the faults card is a fault. A skill that names more than ten others (ask-matt, 26) is an index: its node stays, its arrows are left out, a card says so.

**Accepted.** `.archify/workflow-skill-chain-skills-20261201-214500/skill-chain.html`: `check` 0 findings; `finalize` passed all four gates with 56 sources verified at commit 84dbd8b (31 nodes, 34 arrows; the scope and graphify skill files were uncommitted and are named in text). chief-of-staff is now in the chain with its four hand-offs (retro, line 53; to-spec, to-tickets and implement-spec, line 54). Read against the skill files: chief-of-staff, triage, setup-matt-pocock-skills, implement and to-spec match their lines. No fault: every skill named is installed. The first page, `…-205500`, predates the review fixes.

**Did the graph add anything? No.** A graph of the chain's skills was built in `.scope-graphs/_skills/`. Its structure layer (free, 0.3 s) has 199 nodes and 169 `contains` edges and not one relation between two skills, so the plain read is the whole diagram. The concepts layer was not built: 30 files (about 22,800 words) is over the 20-file limit set for this ticket, and a hand-off between skills is a naming in the text, which the plain read already has. So the answer rests on the structure layer and on that argument, not on a model pass.

**Relations from a graph.** `check --page skill-chain` takes a graph as its third path and then holds any arrow the packet does not state to the shared graph rules of ticket 06: absent from the graph, inferred and unmarked, or ambiguous and drawn are faults, and the ambiguous relations left off are counted in the note. Four tests cover this on a saved graph with one inferred and one ambiguous relation. No real page draws such an arrow, since no concepts layer exists for the skills.

**For the owner: the glossary.** `GLOSSARY.md` defines a scope packet and a scope page as about one effort, and does not define the two terms this page adds. It was not edited. Proposed wording for its "Scope pages" section:

- **Skills packet**: the facts the helper reads from the project's skills folder, the same on every reading: each skill, the skills it names and the tracker files it mentions. It stands where the scope packet stands for the one scope page that asks about no effort. _Avoid_: skill packet, skills scope packet.
- **Skill chain**: the scope page that shows which skills name which, and what each does with the tracker files. It is drawn from the skills packet.
- In **Scope page**, change "to answer one question about an effort" to "to answer one question about an effort, or, for the skill chain, about the skills folder".

**Left open.**
- `skills.mjs` repeats `git()` and the fence marking of `scope.mjs`, which cannot be imported because it runs on import. `Unanswerable` now comes from `common.mjs`.
- Node type is checked; lanes and layout are not.
- An indented line counts as a code block only after a blank line and outside a list; a paragraph indented four spaces for another reason would be skipped.
- The graph's staleness warning names "the effort" in its message when the packet is a skills packet.
