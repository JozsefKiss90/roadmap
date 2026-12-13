# 49: Dry-run diagnostic investigation (ticket 19 review)

Ticket: T-TOK-DIAG
Type: analysis
Status: needs-triage
Blocked by: 19
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: sequence-revision-1.md §4; dry-run-diagnostics.md
Requirements: MET-PRO-11, MET-RUN-08, JQS-ACC-02, TOK-EVD-03
Experiments: PF (dry run), read only
Authorisation: implementation not authorised (2026-12-13); awaits the owner's review of `sequence-revision-1.md`
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: completes the first-pass diagnostics from the dry run's existing raw evidence. No new run.

## Objective

Finish the diagnosis of the dry run, so that E0-S and the E8r and E8o arms rest on established facts and not on hypotheses.

## Deliverables

- **Reasoning function.** A rubric with six classes, committed before the first pass: necessary planning, productive diagnosis, repeated reasoning, redundant exploration, unsuccessful repair, unclassifiable. Every assistant request of the four runs with more than 200 reasoning tokens is classified. The report gives tokens and decode seconds per class and per run.
- A second, independent pass over a 20% sample, with the agreement between the two passes reported.
- **Missing attribution.** The 67,662 summary tokens have no stored reasoning. The report states that share as unclassifiable and does not estimate it.
- **Compaction behaviour confirmed on the stub endpoint** (`TO/profiles/E0/probes/stub_openai.py`, CPU only): when the summary is requested; when it is applied; what the database records in each case; and whether a queued request times out at 300 s and is retried.
- **Context growth.** The first-pass attribution checked (tool output, kept reasoning, other output), with repeat reads split into before and after an applied compaction.
- **A validity verdict for each of H01, H08, N02 and N07:** valid, or invalid with the defect named. Evidence: the evaluator at base and at reference (JQS-ACC-01); the size of the reference change against the envelope; and whether an allow-list rejection blocked a verification the task needs.
- Candidate values for E8r and E8o (ticket 55), with the evidence for each.
- `dry-run-diagnostics.md` in its final form, and answers with evidence to OD-3 and OD-4 of `sequence-revision-1.md`.

## Dependencies and blocking conditions

- 19 T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit gate) (`19-screening-dry-run.md`)
- Blocking condition: the owner chooses who reads the reasoning text for the classification. It is raw session text and stays local unless the owner says otherwise.
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-13).

## Allowed mutation scope

- `.scratch/token-optimisation/dry-run-diagnostics.md` and `dry-run-diagnostics.py`
- `.scratch/token-optimisation/diagnostics/` (the rubric and the class counts)
- Reads copies of the dry run's raw evidence. Writes nothing under `TO/runs/` or `TO/experiments/`.
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing a task, an evaluator, CFG-E0 or the dry-run evidence.
- Calling reasoning wasteful without the rubric's evidence.
- Any model run, and any GPU use.

## Acceptance tests

- The script reproduces every number in the report.
- The class totals equal M07 for each run.
- No prompt, reasoning or tool text is in any committed file (`npm run evidence:scan` and a manual check of `diagnostics/`).
- Each of the four tasks has a verdict.

## Benchmark requirements

None (reads the dry-run records).

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

`.scratch/token-optimisation/dry-run-diagnostics.md` and `diagnostics/`: counts, durations and class totals only (TOK-EVD-03).

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- The report is final and reproducible.
- The four verdicts are recorded. The tasks stay in JQS-S unless a verdict is invalid.
- OD-3 and OD-4 have evidence-based answers for the owner.

## Upstream reuse implications

The rubric is generic and can move to agentkit with the methodology.
