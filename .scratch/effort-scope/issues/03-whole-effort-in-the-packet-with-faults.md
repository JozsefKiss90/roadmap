# 03: Whole effort in the packet, with faults

**What to build:** The scope packet covers the whole effort, not only its tickets, and reports what is wrong with it. After this ticket a partner sees an effort's faults on the frontier map itself, and the map is still drawn when the effort is broken. See "Reading an effort" and "Faults in an effort" in the [scope pages spec](../spec.md).

`read` adds the map (its sections and each "decisions so far" line with the ticket it links to), every spec file (status, headings, outgoing links), each ticket's outgoing links, and the other files in the effort listed by path and kind. It reports five fault kinds: a blocker that names a missing ticket, a blocking cycle, a duplicate ticket number, a missing or unknown status, and a dead link.

**Blocked by:** 02

**Status:** ready-for-agent

- [x] An effort with several spec files is read as having several specs
- [x] An effort without a map is read without a fault
- [x] Each "decisions so far" line of a map is tied to the ticket it links to
- [x] Links are read from standard markdown links; a relative link resolves against its own file and a fragment is matched against the target's headings
- [x] PDFs, images and other non-markdown files are listed by path and kind and never parsed
- [x] Each of the five fault kinds is reported, naming the tickets or links involved
- [x] An unknown status is kept verbatim in the packet as well as reported
- [x] Tests cover an effort with two specs, an effort containing a PDF, and one sample effort per fault kind
- [x] The frontier map shows the effort's faults on the page
- [x] A frontier map is still delivered for an effort with faults

## Comments

### 2026-12-01: done

The helper's `read` now covers the whole effort. Its tests are in the same file as before and number 27. The status stays `ready-for-agent`, as on other finished implementation tickets.

**Added to the packet.**

- `files`: every file of the effort by path, with a `kind` (`ticket`, `wayfinding-map`, `spec`, `markdown`, `pdf`, `image`, `other`) and, for markdown, its line count. Only markdown is opened.
- `wayfinding_map`: null when the effort has none, which is not a fault. Otherwise its title, its second-level sections with line ranges, its links, and `decisions`: one entry per list line under "Decisions so far", with the line number, the text of its first link and the ticket its first ticket link leads to. A line that reaches no ticket has `ticket: null`.
- `specs`: one entry per spec file with its title, status and links. A spec is a file at the top of the effort named `spec.md` or `spec-<name>.md`, which covers every spec in the tracker today.
- `links` on each ticket, on the map and on each spec: the line, the link text, the target as written, the path it resolves to from the repository root, the fragment, and the ticket number when the path is a ticket file.
- `faults`: each with a `kind`, a `message` a page can copy, the `tickets` involved, and the details of its kind (`blocker`; `files`; `status`; or `file`, `line`, `target` and `reason`).

**Decisions made here.**

- **Headings stay in one place.** The spec lists headings under each ticket and spec. They are in the packet's `headings` list, each with its file, and are not repeated under the ticket or spec, so there is one copy to cite.
- **Known statuses are the spec's eight:** `open`, `claimed`, `resolved` and the five triage roles. An unknown status is kept as written, capitals included. `done` is therefore reported as unknown, and it still closes its ticket as before. See the open question below.
- **A blocker that names no ticket** is a fault and still keeps its ticket blocked.
- **A blocking cycle** is reported once with every ticket in it. A ticket blocked by itself is a cycle of one.
- **Links.** Inline links and images are read; reference-style links are not. Links inside fenced code, code spans and HTML comments are skipped, since the map's own comment line holds a sample link. An address with a scheme is recorded and never checked. A relative link resolves against its own file, and one that starts with a slash against the repository root. A target outside the effort, such as the glossary, is checked on disk. A fragment on a markdown target is matched against that file's headings the way GitHub names them; a line range such as `#L3-L5` is accepted. Links are read from tickets, the map and specs only, not from other markdown such as research files.
- **Installed packages and hidden folders are skipped.** One effort holds a `node_modules` folder with about 4,000 files, which made its packet over a megabyte. Folders named `node_modules` or starting with a dot are left out of `files`, `headings` and `uncommitted`.
- **Faults never change the exit code** of `read`.

**On the frontier map.** A `Faults` card in rose lists the faults by kind with their messages, five per kind at most, and every ticket a fault names is marked in its sublabel, so a fault past the fifth is still visible on its ticket. Tickets sharing a number get distinct node ids. A ticket that waits on a cycle without being in it has its own lane.

**Faults in the tracker today.** Only one effort has any: ai-roadmap-redesign has twelve status faults, all `done` (tickets 03 to 14). The other efforts have none, and every link in them resolves. The observability map's nine decision lines each tie to their ticket.

**Open for the owner.** `done` is used by twelve tickets and the spec's known set leaves it out, so each is reported. Either add `done` to the known statuses or change those tickets to `resolved`.

**Accepted on a page.** A frontier map of ai-roadmap-redesign was delivered through `check` and Archify `finalize` with its `Faults (12)` card and twelve marked tickets (`.archify/workflow-frontier-map-ai-roadmap-redesign-20261201-192500/`). The other four fault kinds are covered by the sample efforts in the tests; no real effort has one to draw.

**Review.** The code review reproduced these faults in the helper, all fixed and each with a test:

- Tickets sharing a number shared one state, so an open twin of a resolved ticket left the frontier, and a cycle through a shared number was missed. Each ticket now keeps its own state, and a shared number blocks until all its tickets are resolved.
- With the whole tracker ignored by git, `uncommitted` listed files of other efforts.
- A comment mark quoted in a code span hid every later link of the file; a line such as "```sh``` text" was taken for a fence.
- A target with round brackets was cut short and reported dead; a link whose text is an image was not read.
- A heading with emphasis marks, and a fragment with percent-encoding, were reported as "no such heading".
- `Blocked by: 04B, after 2026-05-01` read the date as three blockers and dropped `04B`.

The packet key for the map is `wayfinding_map` and its file kind `wayfinding-map`, since the glossary keeps "map" for the framework map.

**Left as is.**

- Reference-style links, setext headings and numbered or indented "decisions so far" lines are not read. The tracker has none.
- A status that closes a ticket is held in lower case without its remark (`Done (shipped).` reads `done`); any other unknown status is kept exactly as written.
- Only `trail` and `build` have a whole expected packet; the other samples are compared on the parts each test is about.
- A ticket file with no lines gets a header of line 1 in a file of 0 lines, which `check` cannot accept.
