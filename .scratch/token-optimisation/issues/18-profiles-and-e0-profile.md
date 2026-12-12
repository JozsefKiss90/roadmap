# 18: Profile mechanism and the E0 profile; answer the OCO-06 questions

Ticket: T-OCO-1
Type: implementation
Status: ready-for-agent
Blocked by: 05, 10
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-opencode.md §6.1 (OCO-01, 03–06), §7
Requirements: OCO-01, OCO-03…06, OCO-NFR-01, OCO-NFR-02
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Build `TO/profiles/E0/` reproducing the ticket-07 qualified configuration with no cloud component, and the per-arm profile mechanism every experiment uses.

## Deliverables

- `TO/profiles/E0/` with `manifest.json` (OCO-03), the `local-qwen38` provider only, pinned versions; the per-arm install prefix convention (OCO-04).
- Fixed-prefix measurement in a fresh session (OCO-05, M26).
- Answers to the OCO-06 questions and OCO-Q1 in the profile README, from the ticket-07 records.
- PF passes with the E0 profile active (OCO-NFR-02).

## Dependencies and blocking conditions

- 05 T-MET-3 Experiment runner: archive clone, isolation, profiles, interleaving, canary (`05-experiment-runner.md`)
- 10 T-TOK-PF Security and isolation preflight PF: implementation and first record (`10-security-preflight.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/profiles/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing `~/.config/opencode/` or the production llama profile.
- Running E0 (T-OCO-3).

## Acceptance tests

- Delete-and-recreate the E0 directory and get an identical manifest hash (OCO-NFR-01).
- PF passes with E0.
- The fixed-prefix measurement is repeatable within 1%.

## Benchmark requirements

One fresh-session fixed-prefix measurement (no task), under PF and the GPU lock.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E0-profile/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Delete `TO/profiles/E0/`.

## Definition of done

- E0 profile committed with manifest.
- PF record with E0 passing.
- README answers OCO-06.

## Upstream reuse implications

The profile mechanism is generic (agentkit run); the E0 content is workstation data.
