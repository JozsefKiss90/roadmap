# 01: Tool-matrix rows and overlap groups before any trial

Ticket: T-OCO-2
Type: implementation
Status: ready-for-agent
Blocked by: none
Wave: W0 (complete)
Owning repo: roadmap
Spec: spec-opencode.md §6.1; spec.md §25
Requirements: OCO-02, TOK-UPS-05
Authorisation: implementation not authorised (2026-12-12)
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
