# Requirements traceability matrix

Status: amended for the owner's Phase 3 decisions and Phase 4 ticketing (2026-12-12). Owner: roadmap. It covers the seven specs:

| Prefix | Spec |
|---|---|
| TOK | `spec.md` |
| MET | `spec-methodology.md` |
| OCO | `spec-opencode.md` |
| DET | `spec-deterministic.md` |
| RES | `spec-resources.md` |
| JQS | `spec-jarvis-suite.md` |
| INF | `~/AI/artifacts/inference-optimisation/SPEC.md` |

Tickets (T-*) are the formal Phase 4 tickets in `issues/` (INF tickets use the AI numbering 11–19). `ticket-graph.md` holds the dependency graph and the requirement → ticket coverage report. The check script described in §8 confirms that every defined requirement ID appears here and that every ID cited here is defined.

## 1. Experiments

| Exp. | Owning requirement | Method requirements | Gates | Task set | Tickets |
|---|---|---|---|---|---|
| PF | TOK-SEC-01, TOK-SEC-02, TOK-SEC-03, TOK-SEC-10…14 | MET-PRO-10, MET-CON-04, MET-CON-05 | G-H7 | canary + isolation tests | T-TOK-ISO, T-TOK-PF, T-TOK-DRY |
| E0 | OCO-10, OCO-01 | MET-PRO-01…12, MET-STA-01…07 | G-H* (evaluated, no decision) | JQS-Q + JQS-E2E | T-OCO-1, T-OCO-3, T-JQS-5, T-MET-7 |
| E0-S | OCO-16, OCO-17 (revision 1) | MET-PRO-12, MET-PRO-14…18, MET-RUN-10, MET-RUN-11, MET-STA-01 | G-H* (evaluated, no decision; applicability fixed, MET-PRO-16) | JQS-S | T-OCO-13 |
| E1a | OCO-11 | MET-PRO-05 | G-H*, G-P1, G-P3 | JQS-S → JQS-Q | T-OCO-4 |
| E1b | OCO-12 | MET-PRO-02 | G-H*, G-P3 | JQS-S → JQS-Q | T-OCO-4 |
| E1c | OCO-13 | MET-PRO-05 | G-H*, G-P3 | JQS-S → JQS-Q | T-OCO-4 |
| E1d | OCO-14 | MET-CON-02 | G-H*, G-P3 | JQS-S → JQS-Q | T-OCO-4 |
| E1 | OCO-15, TOK-GOV-02 | MET-PRO-12 | G-H*, G-P* | JQS-Q | T-OCO-4 |
| E2 | OCO-20, OCO-24 | MET-MTR (M12, M26) | G-H*, G-P1, G-P3, G-H10 | JQS-S → JQS-Q | T-OCO-5 |
| E3 | OCO-21, OCO-24 | as E2 | as E2 | as E2 | T-OCO-5 |
| E3h | OCO-22, OCO-24 | MET-PRO-05 | G-H*, G-P3, G-H7 | as E2 | T-OCO-5 |
| E3r | OCO-23 | — | as E2 (DEFER allowed) | as E2 | T-OCO-5 |
| E4 | OCO-30, OCO-32, TOK-SEC-05, TOK-SEC-06 | MET-CON-02 | G-H*, G-P2 | JQS-S → JQS-Q | T-OCO-6 |
| E4c | OCO-31, OCO-32 | MET-CON-02 | G-H*, G-P2 | as E4 | T-OCO-6 |
| E5 | OCO-40 | MET-MTR (M18) | G-H*, G-P2, G-P6 | JQS-S → JQS-Q | T-OCO-7 |
| E6 | DET-F-30, DET-F-01…13 | MET-PRO-05, MET-CON-06 | G-H*, G-P1, G-P3 | JQS-S → JQS-Q | T-DET-4, T-DET-5, T-DET-9 |
| E6r | DET-F-31, DET-F-13 | MET-PRO-05 | G-H*, G-P* | H03, N03 + JQS-Q | T-DET-9 |
| E7 | DET-G-30, DET-G-01…14 | MET-PRO-09 | G-H*, G-P1, G-P6 | JQS-S → JQS-Q | T-DET-2, T-DET-3, T-DET-8 |
| E7h | DET-H-30, DET-H-01…10 | MET-MTR (M05) | G-H*, G-P2, G-P6 | H01, H02, H09, N02, N03 + JQS-Q | T-DET-6, T-DET-7, T-DET-10 |
| E7i | RES-I-30, RES-I-01…12 | MET-MTR (M21) | G-H*, G-C1, G-P4 | JQS-SEQ | T-RES-1, T-RES-2 |
| E8 | OCO-50 | MET-MTR (M06, M07, M18) | G-H*, G-P1, G-P2 | JQS-S → JQS-Q | T-OCO-8 |
| E8r | OCO-54 (revision 1) | MET-PRO-12, MET-PRO-14, MET-PRO-19 | G-H*, G-P1, G-P2 | probe on H01, then JQS-S → JQS-Q | T-OCO-14 |
| E8o | OCO-55 (revision 1) | MET-PRO-12, MET-PRO-14, MET-PRO-19 | G-H*, G-P1, G-P2 | probe, then JQS-S → JQS-Q | T-OCO-14 |
| E8b.1–E8b.4 | OCO-56 (revision 1) | MET-PRO-14, MET-PRO-19, MET-STA-08, MET-OUT-07 | G-H*, G-P1, G-P2 | probe on H08, then JQS-S → JQS-Q | T-OCO-15 (E8b.5 is the feasibility probe of E8c, T-OCO-8) |
| CFG-MVE | OCO-57, TOK-GOV-11 (revision 1) | MET-PRO-19 | G-H* (evaluated, no decision) | JQS-S, feasibility only | T-OCO-16 |
| E8t | OCO-51 | — | G-H*, G-P* | as E8 | T-OCO-8 |
| E8m | OCO-52 | MET-CON-03 | G-H*, G-H7 | as E8 | T-OCO-8 |
| E8c | OCO-53 | MET-MTR (M13, M21) | G-H*, G-P1, G-C1 | L tasks with compaction | T-OCO-8 |
| E9a.0 | INF-30, INF-35, INF-38 | MET-STA-05 | INF-36 | prompt set | INF 19, 13 |
| E9a.1 | INF-31, INF-20 | MET-STA-05 | INF-36 | prompt set | INF 12, 13 |
| E9a.2 | INF-32, INF-20 | MET-STA-05 | INF-36 | prompt set | INF 12, 13 |
| E9a.3 | INF-33, INF-20 | MET-STA-05 | INF-36 | prompt set | INF 12, 13 |
| E9a.4 | INF-34 | MET-STA-05 | INF-36, G-C1 | prompt set | INF 14 |
| E9b | INF-40 | MET-PRO-12 | G-H*, G-P1, G-P2 | JQS-Q | INF 15, T-OCO-12 (run) |
| E10 | RES-J-30, RES-J-01…09, INF-50 | MET-COH-01 | G-H*, G-C1 or G-C2 + G-C3 | JQS-SEQ + delegation jobs | T-RES-3, T-RES-4, INF 16 |
| E11 | MET-PRO-20, TOK-GOV-05, TOK-ACC-03, JQS-10 | MET-STA-01 | all applicable | JQS-Q + JQS-E2E (N08) | T-JQS-6, T-TOK-E11 |
| X1 | TOK-UPS-02, TOK-UPS-03, TOK-UPS-04 | MET-CON-01 | G-H*, G-P* | JQS-X | T-TOK-X1 |
| CL | OCO-60, TOK-SEC-04 | MET-COH-02 | G-H* + TOK-SEC-04 | as authorised | T-OCO-10 |

## 2. Profiles F–J

| Profile | Requirements | Experiments | Generic component | Jarvis adapter |
|---|---|---|---|---|
| F | DET-F-01…13 | E6, E6r | `agentkit/context` | `TO/jarvis/context.json` |
| G | DET-G-01…14 | E7 | `agentkit/verify` | `TO/jarvis/checks.json` |
| H | DET-H-01…10 | E7h | `agentkit/patch` | `TO/jarvis/patch-ops/` |
| I | RES-I-01…12 | E7i | `agentkit/batch` | `TO/jarvis/` sequence definition |
| J | RES-J-01…09, INF-50, INF-51 | E10 | `agentkit/batch` + delegation schema | `TO/jarvis/delegation/` |

## 3. Metrics

All metrics are defined in MET-MTR (`spec-methodology.md` §6.4) and recorded per MET-RUN-03.

| Metric | Source requirement | Brief origin | Used by gates | Main experiments |
|---|---|---|---|---|
| M01 / M02 | MET-PRO-09 | §12.3 acceptance, correctness | G-H1 | all |
| M03 | MET-PRO-08, JQS-05 | visual fidelity | G-H11 | look-changing tasks |
| M04 | MET-PRO-11 | wall-clock | G-P1 | all |
| M05 | MET-PRO-09, JQS-06 | scope violations | G-H2 | all, E7h |
| M06 | MET-RUN-06, INF-10 | generated tokens | G-P2 | E4, E5, E8, E9b |
| M07 | MET-ACC-04 | reasoning tokens | G-P2 | E8 |
| M08 / M09 / M10 | INF-10 | uncached, cached, total input | G-P3 | E1*, E3h, E6 |
| M11 / M12 | MET-RUN-06 | tool-call and tool-output tokens | G-P3 | E1b, E2, E3, E7 |
| M13 | MET-ACC-04 | compaction | — | E1a, E8c |
| M14 | RES-J-08, INF-50 | delegated tokens | G-C2 | E10 |
| M15 | MET-PRO-09 | first-pass correctness | G-P6 | E5, E7, E7h |
| M16 / M17 / M18 | MET-RUN-03 | turns, tool calls, repairs | G-P* support | E4, E6, E7, E8 |
| M19 | MET-STA-05 | peak context | G-P3 | E1a, E4c |
| M20 / M21 | TOK-NFR-03, RES-I-06 | RAM/VRAM, contention | G-H6, G-C1, G-C3 | E7i, E8c, E9a.4, E10 |
| M22 | MET-PRO-11 | human intervention | G-P5 | all |
| M23 | MET-STA-02 | reproducibility | G-H8 | all |
| M24 | MET-PRO-11 | infrastructure failures | G-H10 | all |
| M25 | MET-RUN-03 | energy | — | optional |
| M26 | OCO-05 | fixed prefix | G-P3 | E1c, E2, E3, E8m |
| M27 | MET-STA-05 | inference-time proxy | — | reporting only |
| M28 | MET-RUN-03, MET-STA-08 | time decomposition (ticket 19 review) | — | all; reported per run |
| M29 | MET-RUN-03, MET-STA-08 | prefix stability (ticket 19 review) | MET-OUT-07 | E1a, E1c, E2, E3, E3h, E6 |
| P1–P5 | MET-PRO-11 | §12.1 primary engineering metrics | G-P1, G-P4, G-P5, G-C2 | all |

## 4. Adoption gates

| Gate | Defining requirement | Brief §13 row | Kind | Applied in |
|---|---|---|---|---|
| G-H1 | MET-STA-04 | correctness regression | hard | all |
| G-H2 | MET-PRO-09 | forbidden mutations | hard | all |
| G-H3 | MET-PRO-09 | asset contract | hard | Jarvis tasks |
| G-H4 | DET-G-11 | geometry | hard | Jarvis tasks |
| G-H5 | DET-G-03 | prototype regression | hard | Jarvis tasks |
| G-H6 | TOK-NFR-03, RES-I-06 | minimum RAM | hard | all |
| G-H7 | TOK-SEC-01, TOK-SEC-02 | security and privacy | hard | all |
| G-H8 | TOK-NFR-01 | reproducibility | hard | all |
| G-H9 | TOK-ACC-05 | rollback | hard | each mechanism |
| G-H10 | OCO-06 | tool compatibility | hard | third-party tools |
| G-H11 | JQS-04, JQS-05 | visual acceptance | hard | look-changing tasks |
| G-P1 | MET-OUT-01 | median wall-clock ≥ 15% | performance | all |
| G-P2 | MET-OUT-01 | generated tokens ≥ 20% | performance | all |
| G-P3 | MET-OUT-01 | input tokens ≥ 15% | performance | all |
| G-P4 | RES-I-30 | (new) throughput, batch | performance | E7i, E10 |
| G-P5 | MET-OUT-01 | (new) operator time | performance | all |
| G-P6 | MET-OUT-01 | (new) first-pass correctness | performance | E5, E7, E7h |
| G-C1 | RES-J-02 | primary slowdown < 5% | contention, interactive | E7i, E8c, E10 |
| G-C2 | RES-J-02 | (AM-4) system throughput, batch | contention, batch | E10 |
| G-C3 | RES-J-02 | (AM-4) primary step ceiling, batch | contention, batch | E10 |
| INF-36 | INF-36 | speculative-decoding rules | inference | E9a.* |

## 5. Representative tasks

| Task | Category / brief §11 class | Requirements | Suites | Experiments |
|---|---|---|---|---|
| H01 | H / existing asset material refinement | JQS-01, JQS-03, JQS-07 | S, Q | all; E7h |
| H02 | H / palette and shared look | JQS-01, JQS-03 | Q, SEQ | all; E7h, E7i |
| H03 | H / multi-asset visual redesign | JQS-01, JQS-03 | Q | all; E6r |
| H04 | H / new standalone asset (historical) | JQS-01, JQS-03 | Q | all |
| H05 | H / shader or rendering defect | JQS-01, JQS-03 | Q | all |
| H06 | H / layout integration | JQS-01, JQS-03 | Q | all |
| H07 | H / regression correction | JQS-01, JQS-03 | Q | all |
| H08 | H / test and verification extension | JQS-01, JQS-03 | S, Q, SEQ | all |
| H09 | H / asset registration and metadata | JQS-01, JQS-04 | Q | all; E7h |
| H10 | H / documentation and evidence | JQS-01 | Q | all |
| N01 | N / new standalone three.js asset (§11.1) | JQS-02, JQS-04, JQS-ACC-04 | Q | all |
| N02 | N / new asset registration | JQS-02, JQS-04 | S, Q, SEQ | all; E7h |
| N03 | N / new asset integration (§11.2) | JQS-02, JQS-04 | Q | all; E6r, E7h |
| N04 | N / novel geometry, material, animation | JQS-02 | Q | all |
| N05 | N / verification-mechanism extension | JQS-02 | Q, SEQ | all |
| N06 | N / regression without reference | JQS-02, JQS-04 | Q | all |
| N07 | N / test-and-fix without reference | JQS-02 | S, Q | all |
| N08 | N / end-to-end generation, registration and integration (R-3) | JQS-10, JQS-09 | E2E | E0 (calibration), E11 |
| C01–C03 | C / cross-project (C01, C02 initial candidates; C03 supplementary) | TOK-UPS-03, JQS-ACC-01, JQS-11 | X (C01, C02 also Q) | X1, E11 |
| C04 | C / cross-project, deferred (R-6) | JQS-11 | — | reconsidered after generic qualification |

## 6. Coverage of the brief (`~/Code/prompt.md`) and owner amendments

| Brief section / amendment | Requirements |
|---|---|
| §3 repository ownership | ADR 0006; TOK-ARC-01…05 |
| §4 baseline, ticket 08/09 | TOK-GOV-07, TOK-GOV-08, OCO-01, INF-30 |
| §5 six domains | `spec.md` §9 domain column |
| §6 priority matrix | `spec.md` §9; OCO-02 |
| §7 Profiles F–J | DET-F/G/H, RES-I/J (§2 above) |
| §8 speculative decoding; AM-3 | INF-20…37, INF-40 |
| §9 target architecture | `spec.md` §5 (LC-1…LC-11) |
| §10 experimental sequence | `spec.md` §9; TOK-GOV-01…05 |
| §11 task suite; AM-2 | JQS-01…08, §6.2–§6.5 |
| §12 methodology | MET-PRO, MET-CON, MET-MTR, MET-RUN, MET-STA |
| §13 adoption gates | MET-GAT, MET-OUT |
| §14 tool lifecycle; AM-7 | TOK-UPS-05, TOK-UPS-06, TOK-UPS-07 |
| §15 generic extraction; AM-1 | TOK-UPS-01…04; ADR 0006 extraction gate |
| §16 security; AM-6 | TOK-SEC-01…08, MET-CON-01…07 |
| AM-4 Profile J gates | RES-J-01, RES-J-02, G-C1…C3 |
| AM-5 evidence retention | TOK-EVD-01…06 |
| §17 spec architecture | Phase 1 §4 (seven specs) |
| §18 mandatory contents | each spec's numbered sections 1–29 |
| §19 ticketing | `ticket-graph.md`; `issues/`; AI tickets 11–19; `spec.md` §27–§28 |
| R-1 OPS-1 | TOK-SEC-08, TOK-SEC-09, TOK-SEC-10, INF-70 |
| R-2 thresholds | MET-STA-06, MET-STA-07 |
| R-3 novel briefs, N08 | JQS-09, JQS-10 |
| R-4 held-out fixtures | TOK-SEC-14, MET-CON-05 |
| R-5 evidence archive | TOK-EVD-05, TOK-EVD-07, TOK-EVD-08 |
| R-6 C04 deferral | JQS-11 |
| Isolation (W1) | TOK-SEC-11, TOK-SEC-12, TOK-SEC-13 |
| AOS promotion dependencies | TOK-UPS-07, TOK-UPS-08 |
| GPU exclusivity | INF-38 |

## 6a. Cross-cutting requirements (governance, non-functional, programme acceptance)

| Requirement | Verified by | Ticket |
|---|---|---|
| TOK-GOV-06 | Ticket structure review at the ticketing stage (implementation and qualification tickets separate; `Type:` line per ticket) | all tickets (`ticket-graph.md` §7) |
| TOK-GOV-09 | This matrix plus the §8 check (0 untraced IDs) | T-TOK-EVD (trace-check in agentkit) |
| TOK-NFR-02 | agentkit test run in a netns without the roadmap Jarvis tree | T-DET-1 |
| TOK-NFR-04, MET-NFR-01 | Collector design review; M10 identical with collectors on and off (one paired run) | T-MET-2 |
| TOK-NFR-05, MET-NFR-03 | Grep of agentkit and MET schemas for Jarvis/workstation terms (part of the extraction gate) | T-DET-1, T-TOK-X1 |
| MET-NFR-02 | Rebuild a run record from raw and compare hashes | T-MET-2 |
| MET-NFR-* (all) | as above | T-MET-1…6 |
| OCO-NFR-01 | Delete-and-rerun test of one profile directory | T-OCO-1 |
| OCO-NFR-02 | PF network check with the profile active | T-OCO-1, T-TOK-PF |
| TOK-ACC-01 | GATE file per §1 experiment | E11 report |
| TOK-ACC-02 | §2 row has ≥ 1 outcome | E11 report |
| TOK-ACC-04 | PF record per run; MET-COH-01 cohort labels | T-TOK-PF, T-MET-5 |

## 6b. Revision 1: requirements added by the ticket 19 review and by the owner's review of it (2026-12-13)

The owner approved the review's direction on 2026-12-13 and added or reworded the rows from MET-PRO-16 on. All are add-only. `sequence-revision-1.md` gives the reasons and `dry-run-diagnostics.md` the evidence.

| Requirement | Verified by | Ticket |
|---|---|---|
| MET-PRO-13 | Distinct sampling sets and their request counts in the run record, from the relay's request log; declared, effective and inherited values under separate headings | T-MET-8 |
| MET-PRO-14 | Budget and stopping-rule fixtures; each stop and each run not executed is in the GATE | T-MET-10, T-OCO-13, T-OCO-14 |
| MET-PRO-15 | A one-arm baseline fixture analysed with no placeholder arm | T-MET-10, T-OCO-13 |
| MET-PRO-16 | Each task file declares G-H3, G-H4, G-H5 and G-H11 as applicable or not, with a justification; the evaluator and the preflight item enforce it | T-JQS-8, T-MET-10, T-OCO-13, T-OCO-3 |
| MET-PRO-17 | Safety fixtures: a contamination marker and a failed health check each end a run in flight, with the supervising component named in the experiment definition | T-MET-10, T-OCO-13 |
| MET-PRO-18 | Agent execution time, GPU reservation time, window time and operator time apart in the record and the GATE; SR-6 tests for the window limit and the M04 cap | T-MET-9, T-MET-10, T-OCO-13 |
| MET-PRO-19 | Probe records carry `viable` or `not viable` and no outcome of MET-OUT-01…05 | T-OCO-14, T-OCO-15, T-OCO-16 |
| MET-RUN-07 | Lifecycle stages and attribution per request, each marked observed or inferred, on fixtures and on the rebuilt dry-run records; a fixture where only the prompt hash matches is not classified by it | T-MET-8 |
| MET-RUN-08 | Class totals; the unexplained residual within 2% on the rebuilt dry-run records | T-MET-8, T-TOK-DIAG |
| MET-RUN-09 | `dirty`, the diff hash and the untracked-file inventory in the pins; a refusal test for a dirty ledger command | T-MET-9 |
| MET-RUN-10 | Reconciliation accuracy, request coverage, token completeness and time completeness reported apart; a cancelled-request fixture stays incomplete | T-MET-8, T-MET-9, T-OCO-13 |
| MET-RUN-11 | The runner configuration's bytes in the raw evidence and its hashes in the record; a test that an edit after the start is detected | T-MET-9, T-OCO-13 |
| MET-RUN-12 | A fixture with a verification pattern match and no established result reports the candidate count and a `null` M15 and M18 | T-MET-9 |
| MET-STA-08 | The cache and context block in the GATE of every experiment that changes the prompt or the context | T-MET-10, T-OCO-4, T-OCO-5 |
| MET-STA-09 | Agreement reported as "not assessed" below three repetitions | T-MET-10 |
| MET-OUT-07 | The cache-damage rule evaluated from the MET-STA-08 block | T-MET-10, T-OCO-5 |
| OCO-16 | The E0-S GATE (baseline, no decision); at most 12 runs, the first repetition before SR-4 | T-OCO-13 |
| OCO-17 | E0's trimmed definition, recorded after the E0-S review and before E0's first run | T-OCO-3, T-OCO-13 |
| OCO-54, OCO-55 | The E8r and E8o probe records and GATEs, each with CFG-E0 as its control | T-OCO-14 |
| OCO-56 | Ticket 49's verified behaviour of 2.4.5; the E8b probe records, each citing the probe that verified its setting | T-TOK-DIAG, T-OCO-15 |
| OCO-57 | The CFG-MVE plan and manifest, feasibility only, with CFG-E0's profile hash unchanged | T-OCO-16 |
| DET-H-31 | N02 reported apart in the E7h GATE | T-DET-10 |
| JQS-12 | The before-and-after verdict table for every task's evaluator | T-JQS-7 |
| JQS-13 | Each applicable gate passes at base and at reference and fails on its seeded failing fixture; a workspace with replaced check scripts still fails | T-JQS-8 |
| TOK-GOV-10 | A recorded deferral per deferred experiment (approved, OD-1): DEFERRED, not REJECTED | T-OCO-5, T-OCO-6, T-OCO-7, T-DET-9 |
| TOK-GOV-11 | Feasibility runs recorded apart from treatment runs; no `SEL-k` manifest and no CFG-E0 file changed by one | T-OCO-14, T-OCO-15, T-OCO-16 |

## 7. Requirement → ticket index

Superseded by the generated coverage report in `ticket-graph.md` §7, which lists, for every requirement ID, the tickets that implement or qualify it.

Family-level summary (the per-ID report is `ticket-graph.md` §7):

| Requirement family | Tickets |
|---|---|
| TOK-SEC-01…14 | T-TOK-ISO, T-TOK-PF, T-TOK-DRY, T-OCO-5, T-OCO-6, T-OCO-10, AI 18 |
| TOK-EVD-01…08, TOK-GOV-09 | T-TOK-EVD |
| TOK-UPS-01…08 | T-TOK-X1, T-TOK-UPS |
| TOK-ARC-05, INF-11 | AI 11, T-TOK-LEDGER |
| MET-TSK-01…04, MET-RUN-01…06, MET-PRO-01…12, MET-CON-01…07, MET-STA-01…07, MET-OUT-01…06, MET-ACC-01…04 | T-MET-1…7, T-TOK-DRY |
| OCO-01…06, OCO-10…60, OCO-ACC-01…03 | T-OCO-1…12 |
| DET-F-01…31, DET-G-01…30, DET-H-01…30, DET-ACC-01…06 | T-DET-1…11 |
| RES-I-01…30, RES-J-01…30, RES-ACC-01…02 | T-RES-1…4 |
| JQS-01…11, JQS-ACC-01…04 | T-JQS-1…6, T-TOK-DRY |
| INF-10…70 | AI 11…19 |
| Revision 1 IDs (§6b) | T-TOK-DIAG, T-MET-8…10, T-JQS-7, T-JQS-8, T-OCO-13…16 |

## 8. Consistency check

Revision 1 (2026-12-13): 251 defined, 0 missing, 0 undefined, with the 27 revision-1 IDs of §6b: 15 from the ticket 19 review and 12 from the owner's review of it.

`npm run trace-check` runs `agentkit trace-check` over the six specs and this file (T-TOK-EVD, 2026-12-12: 224 defined, 0 missing, 0 undefined; INF IDs are defined in the inference repository and not checked here). It replaced the one-off script the readiness review used, which:

- extracts every defined ID (a table row whose first cell matches `^(TOK|MET|OCO|DET|RES|JQS|INF)-`);
- confirms each appears in this file, directly or inside a listed range;
- confirms every ID cited here is defined.
