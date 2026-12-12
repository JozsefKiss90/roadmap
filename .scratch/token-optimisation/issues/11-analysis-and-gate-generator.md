# 11: Analysis: results.json, statistics and GATE.md generator

Ticket: T-MET-5
Type: implementation
Status: ready-for-agent
Blocked by: 08
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-methodology.md §6.6–6.9 (MET-STA, MET-OUT, MET-COH)
Requirements: MET-STA-01…05, MET-OUT-01…06, MET-COH-01, TOK-GOV-02, TOK-GOV-03, TOK-ACC-04, TOK-GOV-06
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Turn run records into `results.json` and a GATE.md with the outcome rules applied mechanically.

## Deliverables

- `agentkit analyse <experiment>`: raw values, median, IQR, min/max, failures (MET-STA-02); paired bootstrap 90% interval (MET-STA-03); exact correctness counts (MET-STA-04); depth buckets (MET-STA-05).
- Outcome engine for KEEP/REJECT/DEFER/CONDITIONAL/INCONCLUSIVE (MET-OUT-01…05) reading thresholds from `TO/thresholds.json`; negative results in equal detail (MET-OUT-06).
- Cohort labels; refusal to pool cohorts (MET-COH-01); refusal to analyse a run without a PF record of the same boot (TOK-ACC-04).
- Named control manifests only (TOK-GOV-02); a REJECT/DEFER/INCONCLUSIVE mechanism cannot appear in a later manifest without a new experiment (TOK-GOV-03).

## Dependencies and blocking conditions

- 08 T-MET-2 Collectors: OpenCode DB and export, ledger, resource sampler (`08-collectors.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/analyse/**`, tests
- `TO/thresholds.json` (provisional values from the specs, marked provisional)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Calibrating thresholds (T-MET-7).
- Any experiment run.

## Acceptance tests

- Synthetic datasets with known answers for each outcome class.
- Bootstrap is seeded and reproducible.
- Mixed-cohort input is refused.
- A manifest including a rejected mechanism is refused.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Synthetic test data only.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Tests pass for every outcome class.
- GATE.md template matches the AI GATE layout (verdict, criterion/evidence table, caveats, files).

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).
