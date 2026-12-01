# 02: Frontier map of an effort

**What to build:** The first complete path through the [scope pages spec](../spec.md). A partner names an effort and gets a frontier map: one Archify workflow diagram of its tickets, with resolved, claimed, blocked and open told apart, the blocking arrows drawn and the frontier marked. No graph is involved.

This ticket creates the three parts every later ticket builds on, each in its narrowest useful form:

- the helper command's `read`, printing a scope packet with the effort's tickets (number, slug, title, type, status, blockers), every heading with its file and line range, the frontier, and the commit and dirty flag;
- the router skill, with the shared read, draw and deliver steps and the frontier map as its first branch;
- the output arrangement: one dated folder per page, ignored by git.

It also settles the open question in the spec's Further Notes: how a page cites tracker files that are not yet committed, given that Archify verifies sources against a commit. Record the answer in the skill.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] `read` prints a scope packet as JSON for an effort named by its folder name
- [x] Both header styles are read: the plain lines of wayfinder tickets and the bold lines of implementation tickets
- [x] `Blocked by: none` and `None (can start immediately)` both give an empty blocker list
- [x] A ticket with no type line is read as an implementation ticket
- [x] The frontier follows the tracker's rule: open, unblocked, unclaimed, lowest number first
- [x] Each heading in the packet carries its file and line range
- [x] The packet records the commit and whether any file in the effort differs from it
- [x] The helper has no dependencies beyond the runtime and writes no file
- [x] Tests run `read` on a sample wayfinder effort and a sample implementation effort and compare the printed packet with an expected one
- [x] One test runs `read` over this repo's own efforts and asserts it exits cleanly and finds every ticket file
- [x] The skill is user-invoked, lists the efforts it can see when none is named, and says which scope pages exist
- [x] A frontier map of the observability effort is delivered through Archify `finalize`, and its blocking arrows match the tickets' `Blocked by` lines exactly
- [x] Each ticket on the diagram cites its file as a source and can be opened from the page
- [x] The page states the effort, the commit, the dirty flag and the date
- [x] The page's folder is ignored by git, and no tracker file is changed by a run
- [x] The skill records how pages treat uncommitted tracker files

## Comments

### 2026-12-01: done

The skill is `.claude/skills/scope/`, invoked as `/scope`. The status stays `ready-for-agent`, as on other finished implementation tickets.

**The helper.** `scripts/scope.mjs` is plain Node with no packages. Its tests use Node's own test runner, so nothing was added to the framework map's Vitest setup: `node --test .claude/skills/scope/tests/scope.test.mjs`. Each test copies a sample effort into a fresh git repository and runs the command there.

**Decisions made here that later tickets build on.**

- **When a ticket counts as resolved.** The packet gives each ticket a `state`: resolved, claimed, blocked or open. A ticket is resolved when its status is `resolved`, `done` or `wontfix`, or when it is an implementation ticket with every acceptance box ticked. The last rule is needed because finished implementation tickets in this tracker keep `ready-for-agent`. Boxes are counted anywhere above `## Comments`. Ticket 03 has to decide whether `done`, which twelve tickets use, is a known status or a fault.
- **Ticket numbers are text.** The framework-map effort has a ticket `15b`, so numbers are compared as text and sorted by their leading digits.
- **Two additions to the packet.** Each ticket carries `header`, the line range from its title to its last header line, which is what a page cites for a ticket's facts. The packet carries `uncommitted`, the files of the effort that differ from the commit, beside the dirty flag.
- **Loose header values are read.** A status in any case or with a remark in brackets, and blockers written as links, with a hash, with semicolons or without a leading zero, all read as intended. A file in the issues folder whose name has no ticket number is not a ticket.
- **Ignored files count as uncommitted.** Two efforts are ignored by git, so the list includes ignored files.
- **`read` with no effort lists the efforts**, with ticket counts and frontiers. The spec did not say where that list comes from.

**Uncommitted tracker files (the spec's open question).** Archify refuses a candidate that carries sources unless it is given the repository root, and then checks every source against the committed bytes. Its local-only mode turns off links, not that check. So the rule in the skill is per file: an element whose file is committed and unchanged cites it through Archify, which verifies it; an element whose file is uncommitted carries no Archify source, names its path and lines in its explanation in a fixed form (`Source: <path>:<line>-<end_line> (uncommitted)`), and is marked on the page. A page of a dirty effort is still drawn. Ticket 04's `check` should read that fixed form as the element's source, so that uncommitted elements are checked against the working tree.

**Archify limits found.**

- The frontier map uses Archify's `standard` quality. The `showcase` profile refuses crossing arrows, and a blocker graph of ten tickets already has several.
- A workflow lane has six columns, so the layout puts one lane per blocker depth and starts a further lane after six tickets.
- `finalize` needs a browser. On this machine it found none until `ARCHIFY_CHROME` pointed at Playwright's Chromium; the skill says so.

**Accepted against the files.** A frontier map of the observability effort passed all four `finalize` gates with its ten sources verified at commit `3a4891b`. Its 15 arrows were compared with the `Blocked by` lines of the ten ticket files and are equal. Each ticket opens its file on GitHub at that commit. The layout was also run on framework-map (27 tickets), ai-roadmap-redesign (15) and this effort, where every file was uncommitted; all three passed. `git status` was the same before and after a run.

**Review.** The code review found seven parsing faults in the helper, among them blockers written as links being dropped and an ignored effort reported as clean. All are fixed and each has a test.

**Open for the owner.** The frontier follows the tracker's rule as written, so a ticket marked `needs-info`, `needs-triage` or `ready-for-human` is on the frontier when nothing blocks it, though an agent cannot pick it up. The page shows each ticket's status, so the reader can tell. A blocker that names no ticket keeps its ticket blocked and is named on the page; ticket 03 reports it as a fault.

**Not done.** The comparison of arrows was a one-off script, since `check` is ticket 04. Until then the skill asks the agent to confirm the edges equal the packet's blocker pairs.
