# 04: Grounding check before delivery

**What to build:** No scope page reaches the partner unless everything on it traces to the effort's files. The helper command gains `check`, which compares an Archify candidate with the scope packet and prints findings; the skill runs it before Archify `finalize`, and a fault stops delivery. See "Trust and grounding" and the helper's grounding rules in the [scope pages spec](../spec.md).

This ticket covers the rules that need only the packet. The rules for graph edges come with the ticket scope page.

**Blocked by:** 02

**Status:** ready-for-agent

- [x] `check` takes a candidate and a scope packet, prints findings as JSON, and exits non-zero when any finding is a fault
- [x] A primary element with no source is a fault
- [x] A source whose path or line range is not in the packet is a fault
- [x] A ticket's status, type or blockers stated on the candidate and differing from the packet is a fault
- [x] On a frontier map, an added blocking edge and a dropped blocking edge are each a fault
- [x] A packet read at a different commit from the current one is a warning, not a fault
- [x] Tests pair a sample packet with a passing candidate and with one candidate per rule that breaks only that rule
- [x] The skill runs `check`, then `finalize`, in that order; either failing stops delivery and the skill repairs and reruns within Archify's repair limit
- [x] A warning from `check` is displayed on the delivered page
- [x] The frontier map from ticket 02 passes `check` unchanged, or is corrected until it does

## Comments

### 2026-12-01: done

`check` is in the helper as `scripts/check.mjs`, reached through `scope.mjs check <candidate.json> <packet.json> [--page frontier-map]`. Its 35 tests are in `tests/check.test.mjs`, beside a saved packet and a passing candidate in `tests/check/`; every broken candidate is the passing one with a single change made in the test. The status stays `ready-for-agent`.

**Output.** `{ findings: [{ rule, level, message, element? }], faults, warnings }`. Exit 0 with no fault, 1 with a fault, 2 when the request cannot be answered (a file that cannot be read or is not JSON, a file that is not a packet or a candidate, an unknown page).

**Rules.** Every node of the candidate is a primary element.

| Rule | Fault when |
|---|---|
| `source/missing` | a node has neither `sources` nor the text form |
| `source/not-in-packet` | a source's path is not a markdown file of the packet, or its lines run outside the file |
| `source/wrong-form` | the text form is used for a committed file, or `sources` for an uncommitted one |
| `ticket/unknown` | a node `t<number>` stands for a ticket the packet does not hold |
| `ticket/source` | a ticket node does not cite the header lines of its own ticket |
| `ticket/title` | a ticket node's label does not start with its number, or its explanation with the packet's title |
| `ticket/uncommitted-mark` | the `uncommitted · ` mark of a sublabel does not match the packet |
| `page/subtitle` | the subtitle lacks the packet's effort, commit or uncommitted state |
| `ticket/type`, `ticket/status` | the sublabel states a type or status other than the packet's |
| `ticket/blockers` | no page named: an edge between two ticket nodes is not a blocker pair of the packet |
| `frontier-map/edge-added`, `frontier-map/edge-dropped` | with `--page frontier-map`: an edge that is not a blocker pair, or drawn twice; a blocker pair with no edge |
| `frontier-map/ticket-dropped`, `frontier-map/state`, `frontier-map/frontier` | a ticket with no node; a node `type` that is not its state's; frontier marks that are not the packet's frontier |
| `frontier-map/node-added` | a node that is no ticket of the packet, or a second node for one |
| `frontier-map/faults` | the `Faults (<count>)` card or the `fault · ` marks are not the packet's faults |
| `packet/stale-commit` (warning) | the packet's commit is not the repository's current one |

**Decisions made here.**

- **Two forms of a source.** The text form ticket 02 fixed, `Source: <path>:<line>-<end_line> (uncommitted)` at the end of the explanation, is read as the node's source and checked against the packet like any other. `source/wrong-form` was worth a rule: the text form on a committed file would otherwise skip Archify's check of the bytes, and nothing else would notice.
- **What "in the packet" means.** The path is in the packet's `files` with a line count, and the lines fall inside it. A packet from before `files` (ticket 02's) is checked against its ticket headers and headings instead.
- **Edges are compared by their two ends**, not by their ids. An edge drawn the wrong way round is one added and one dropped.
- **Page rules replace the general edge rule.** With `--page frontier-map` an added edge is reported once, as `frontier-map/edge-added`.
- **A ticket with no status** is stated as `no status`; the frontier map's node table now says so. An unknown status is compared as the packet holds it.
- **Warnings carry `displayed`.** A warning does not stop the page, so the page has to show it. The skill adds the message, word for word, to the "Drawn from" card and reruns `check`, which then prints the warning with `"displayed": true`. That makes "shown on the page" something the helper reports and not only something the skill asks for.
- **Outside git there is no commit warning.**
- **Repair limit.** Archify's is per finding: two focused repairs, then one more after re-reading the contract. The skill applies the same count to `check`, and a repair after `finalize` goes back through `check`.

**Accepted against ticket 02's page.** `check --page frontier-map` on the delivered observability candidate and its packet, both unchanged, prints no fault and one warning: the packet was read at `3a4891b` and the repository is now at `64cdabb`. Against a packet read now it prints no finding.

**For ticket 06.** The graph file is a third path argument, refused for now as a usage error; `findingsFor` has a marked place for its rules. The ticket scope page is an explainer, which has no `nodes`: `check` refuses a candidate without them today, so that ticket has to say what an explainer's primary elements are. Page rules are one function per page in `PAGE_RULES`.

**Accepted on a page.** A frontier map of the observability effort was drawn from a packet read two commits earlier. `check` printed the stale-commit warning, the message went into the "Drawn from" card, `check` then printed it with `"displayed": true`, and `finalize` delivered the page with the sentence in it (`.archify/workflow-frontier-map-agentic-os-observability-20261201-192800/`).

**Review.** The code review found candidates that stated something the packet does not bear out and still passed. Each is now a fault with a test: a ticket node labelled as another ticket; a ticket node citing other lines of its file than the header; a second node for a ticket, or a node that is no ticket, drawn as open and on the frontier; an edge from a node that is not on the page; a subtitle with the wrong effort, commit or uncommitted state; a missing faults card or fault mark. Two wrong refusals are fixed as well: a packet read outside git now has every file uncommitted, as the skill says, and a malformed candidate exits 2 with an error where it used to crash.

**Left as is.**

- Free text is not checked. A node's prose, a card item or an edge label can still state something untrue; `check` holds the fields the skill fixes a form for.
- Arrows cite no source of their own. On the frontier map every arrow is held to the packet's blocker pairs, which is stronger; the pages of ticket 06 onwards must decide this for graph edges.
- The fallback for a packet without `files` stays, so that ticket 02's delivered page can still be checked.
