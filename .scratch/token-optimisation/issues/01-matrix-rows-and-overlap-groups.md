# 01: Tool-matrix rows and overlap groups before any trial

Ticket: T-OCO-2
Type: implementation
Status: done
Blocked by: none
Wave: W0 (complete)
Owning repo: roadmap
Spec: spec-opencode.md §6.1; spec.md §25
Requirements: OCO-02, TOK-UPS-05
Authorisation: authorised by the owner (`/implement` of tickets 01–02, 2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Add the tool-matrix rows the experiments need before any tool is trialled, so that every arm cites a matrix row and an overlap group.

## Deliverables

- Rows in `tool-discovery/tool-matrix.csv` for RTK, `opencode stats`, tree-sitter, ts-morph and speculative decoding / MTP, with status as the matrix vocabulary allows (no new status values).
- Overlap-group assignments for xerj and Repomix as proposed (OCO-Q3 default).
- A short note in the ticket's `## Comments` listing each row with its source.

## Dependencies and blocking conditions

- No ticket dependency.
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `tool-discovery/tool-matrix.csv` (rows added or overlap column edited only)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Installing or trialling any tool.
- Changing Agentic OS, its schema or its status values.
- Running `sync-matrix` or `promote`.

## Acceptance tests

- The CSV parses with the existing matrix loader, and the column count is unchanged.
- Every tool named in OCO-20…53 and DET-F-13/DET-H-08 has a row.
- The diff touches only added rows and the overlap column.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

Text edit only.

## Evidence destination

The commit itself; no run evidence.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Rows and overlap groups committed.
- The trace check still passes.

## Upstream reuse implications

The matrix is the source for later `sync-matrix` into Agentic OS (TOK-UPS-06), which happens only in W7.

## Comments

**2026-12-12, built by an agent.** One commit on branch `jarvis-panel-11-20`, not pushed. No tool was installed or trialled, and nothing was run against Agentic OS (no `sync-matrix`, no `promote`).

Rows added to `tool-discovery/tool-matrix.csv`, appended at the end, 25 columns as before. Each is `Optional / benchmark` (an existing status value), `Proposed here`, origin `Discovery`, verified on GitHub 2026-12-12 (`tool-discovery/evidence/github-repo-check-2026-12-12.tsv`):

| ID | Cluster | Gate | Source |
|---|---|---|---|
| `rtk` | 4F | Admission review | `rtk-ai/rtk`, Apache-2.0; `research.md` row 13; OCO-23 (E3r) |
| `opencode-stats` | 6F | None | `anomalyco/opencode` (built-in subcommand); `research.md` §6F; flags confirmed on 2.4.5 |
| `tree-sitter` | 4A | Admission review | `tree-sitter/tree-sitter`, MIT; DET-H-08 (read-only extraction) |
| `ts-morph` | 4A | Admission review | `dsherret/ts-morph`, MIT; DET-H-08 |
| `speculative-decoding-mtp` | 0B | Benchmark only | `ggml-org/llama.cpp`, MIT; spec.md LC-9 / E9a, INF-30…34 (AI repo) |

Overlap groups in `tool-discovery/overlaps.json` (OCO-Q3 default): `xerj` joins `code-topology`; a new `context-packing` group holds `repomix`. Profile F is not a matrix row yet, so the group has one member and draws no overlap edge until it gets one.

Where this went past the allowed mutation scope, and why:

- **Overlaps are not a CSV column.** The matrix keeps overlap groups in `overlaps.json`, so the "overlap column" edit is made there.
- **OCO-02 says the edits go through the generator and its tests.** One generator test fails unless the committed graph matches its inputs, so `tool-framework.graph.json` is regenerated (881 tools, 1733 edges). The framework-map tests pin the catalogue counts, so `display.test.ts`, `layout.test.ts` and `stack-picture.test.ts` move from 876 to 881 tools (T6 112, T4 104, T0 112). No test logic changed.
- **Not rebuilt:** `framework-map.html`, `obelisk-hologram.html` and the xlsx workbook. They are published pages, and nothing in this ticket asks for them. A later page rebuild picks the rows up.

Acceptance tests:

- The CSV parses with `generate_graph.py`; every row still has 25 columns.
- Every tool named in OCO-20…53 and DET-F-13 / DET-H-08 has a row: chisle, context-mode, headroom, rtk, xerj, codegraph, graphify, serena, tokeneconomizer, claude-mem, repomix, tree-sitter, ts-morph (OCO-53's Qwen3-8B is a model behind `agents.compaction.model`, not a tool).
- The CSV diff is five added lines, with no line removed.
- `python -m unittest discover tool-discovery` (30 tests), `npm run validate`, `npm run typecheck` and `vitest run` (523 tests) pass.
- No trace check exists yet (ticket 09 builds `agentkit trace-check`); this ticket adds no requirement ID, so trace coverage is unchanged.

**2026-12-12, review notes.** Left as they are, for the owner:

- `framework-map.html`, `obelisk-hologram.html` and the workbook still show 876 tools until the pages are next rebuilt (the precedent, 043659e, rebuilt them in the same commit).
- `opencode-stats` and `speculative-decoding-mtp` share a repository with `opencode-opencode` and `llama-cpp`, whose star counts were read on 2026-11-17, so the two rows of each pair disagree on stars until the next repository check.
- `context-packing` holds only `repomix` until Profile F has a matrix row (OCO-02 names Profile F as its other member).
