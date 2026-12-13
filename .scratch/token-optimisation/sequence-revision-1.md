# Sequence revision 1: the ticket 19 review

Status: PROPOSED, 2026-12-13, for the owner's review. Nothing here is authorised. E0-S does not run until the corrective increment (§4) has passed review.

Evidence: `dry-run-diagnostics.md` (first pass), from the four dry-run records under `TO/runs/dry-run-*-E0-r1/`.

## 1. What the dry run showed

| Finding | Number | Consequence |
|---|---|---|
| Decode dominates | 90.6 % of execution time; prompt evaluation 7.2 %; tools 0.7 % | Output and reasoning are the first lever. Input compression saves at most 7.2 % directly |
| Reasoning dominates output | 87.3 % of assistant output; 63.5 % of all generated | E8's reasoning and output budgets move forward |
| Compaction summaries | 24.8 % of execution time; three of seven were never applied | The "missing" requests are explained. Compaction policy becomes a decision (OD-3) |
| The prompt cache works | 93.5 % reuse | Compression must be judged on cache effect, not on logical input alone |
| Context grows from tool output and kept reasoning | 75.9 % and 20.1 % of growth; 28.2 % of read tokens are repeats after a compaction | Dynamic context management ranks above prefix compression |
| No artifact | 0 of 4 accepted; H01, H08 and N02 changed no file | A baseline at the floor cannot discriminate (JQS-ACC-02): E0-S checks this before E0 |
| Tool failures | all 19 are allow-list rejections | M17 needs classes; CFG-E0 stays as it is |

These are diagnostic measurements from one repetition. None is a qualified baseline result.

## 2. What does not change

- Every experiment identifier, control and requirement in the specs.
- CFG-E0. No treatment mechanism is added to the baseline.
- The dry-run evidence: the run records, `GATE.md` and `results.json`.
- The 2 % reconciliation tolerance. It now applies to the unexplained residual (MET-RUN-08) and is not widened.
- The acceptance requirements of every task, N07 included.
- The hard gates, and the rule that a threshold freeze precedes the first decision (MET-STA-07).

## 3. Amendments (all PROPOSED, add-only)

| ID | Where | What it adds |
|---|---|---|
| MET-PRO-13 | methodology | Sampling values recorded for every request |
| MET-PRO-14 | methodology | A machine-time budget and stopping rules in every experiment definition |
| MET-PRO-15 | methodology | Baseline experiments have one arm and no placeholder control |
| MET-RUN-07 | methodology | The lifecycle and attribution of every model request |
| MET-RUN-08 | methodology | Reconciliation classes; the tolerance covers the unexplained residual only |
| MET-RUN-09 | methodology | A `dirty` flag and diff hash for each pinned commit |
| M28, M29 | methodology | Time decomposition; prefix stability |
| MET-STA-08 | methodology | The cache and context block that every compression experiment reports |
| MET-STA-09 | methodology | Agreement is reported only from three or more repetitions |
| MET-OUT-07 | methodology | The cache-damage rule |
| OCO-16 | OpenCode | E0-S, the screening baseline |
| OCO-54, OCO-55 | OpenCode | E8r (reasoning budget) and E8o (output budget), each against CFG-E0 |
| DET-H-31 | deterministic | N02 as E7h's representative workload |
| JQS-12 | suite | Evaluator logs are complete; a diagnostic fix changes no criterion |
| TOK-GOV-10 | master | Priority deferral |

## 4. The corrective increment

All CPU only. None of these tickets starts a model or touches the GPU.

| Ticket | Corrects |
|---|---|
| 49 T-TOK-DIAG | Completes the diagnostics: the function of the reasoning, the stub confirmation of the compaction behaviour, a validity verdict for the four tasks |
| 50 T-MET-8 | Request lifecycle, reconciliation classes, sampling per request |
| 51 T-MET-9 | Time decomposition, the `dirty` flag, tool-failure classes, evaluator duration, operator time, M15 and M18 from the transcript |
| 52 T-MET-10 | Baseline mode in the analysis, agreement wording, the cache block, budgets and stopping rules in the experiment definition |
| 53 T-JQS-7 | The evaluator log cut by `harness.mjs`; no acceptance change |
| AI 19 | The GPU lock helper (INF-38), in the AI repository, on its own authorisation |

**Review gate.** The increment passes when:

- the four dry-run records, rebuilt from copies of their raw evidence, classify the three unattributed requests and leave an unexplained residual within 2 %;
- the rebuilt records carry the time decomposition, and it agrees with `dry-run-diagnostics.md` §1 to within one second per row;
- every task's evaluator gives the same verdict as before the harness fix, at its base and at its reference;
- the owner has reviewed tickets 49–53 and this file.

Metrics that depend on later work stay unavailable, with their reasons: M03 (owner verdict), M11 (not observable in 2.4.5), M27 (needs E0's rates), M14 (needs Profile J).

## 5. Revised order of work

| Step | Work | Gate to enter | GPU |
|---|---|---|---|
| R0 | The owner reviews this revision and tickets 49–55 | — | no |
| R1 | Corrective increment: tickets 49–53. In parallel on the CPU: Profile F, G and H implementation (tickets 27–32) and the Chisle and context-mode admission records (ticket 24) | R0 approved; authorisation per ticket | no |
| R2 | Review of the corrective increment (§4) | R1 done | no |
| R3 | **E0-S** (ticket 54): CFG-E0 on JQS-S, 3 repetitions | R2 passed; a PF in the same boot; AI 19, or the stand-in lock recorded as a deviation | yes |
| R4 | E0-S review: floor check (JQS-ACC-02), the K-4 trim of E0, go or no-go | R3 done or stopped by a rule | no |
| R4a | E9a.0–E9a.3 (AI ticket 13), in the AI track, never during a roadmap measured run | AI tickets 12 and 19; the owner's authorisation in the AI repository | yes |
| R5 | E0 on the trimmed JQS-Q and N08 (ticket 20), calibration (21), threshold freeze (22) | R4 go | yes |
| R6 | Against CFG-E0: E1a–E1d (ticket 23), E8r and E8o (ticket 55); then E1 → SEL-1 | thresholds frozen | yes |
| R7 | E2 (Chisle) and E3 (context-mode) against SEL-1 → SEL-2. E3h and E3r deferred | SEL-1 frozen; admission records | yes |
| R8 | E6, E7 and E7h against SEL-4 → SEL-5. E4, E4c and E5 deferred, so SEL-4 = SEL-3 = SEL-2. E6r deferred | SEL-2 frozen; tickets 27–32 done | yes |
| R9 | E8 against SEL-5, with the values E8r and E8o selected; then E7i, E8t, E8m, E8c → SEL-6 | SEL-5 frozen | yes |
| R10 | The deferred experiments against their original controls, if still wanted; E9b, E10 → SEL-final; E11 | SEL-6 frozen | yes |

The order of R7–R10 depends on TOK-GOV-10 (OD-1). Without it, E3h, E4, E4c and E5 run in their original places before R8.

## 6. Promoted workstreams

| Workstream | Tickets | What "promoted" means | Dry-run evidence |
|---|---|---|---|
| E8 reasoning, output and agent loop | 55 (E8r, E8o), 39 (E8) | The two budgets are measured against CFG-E0 at R6. E8 keeps its control (SEL-5) and its place | 87.3 % reasoning; one 16,384-token request with no output; nine denied commit attempts in N07 |
| E9a native MTP | AI 13 | Its GPU window follows the E0-S review, ahead of E1 | Decode is 90.6 % of the time, and MTP acts on decode alone |
| Profile F, Context Packs | 29, 30, 34 | Implementation starts at R1. E6 runs at R8, ahead of E4 and E5 | 448,841 read tokens; the three timeouts never left exploration |
| Profile G, verification | 27, 28, 33 | As Profile F. E7 runs at R8 | Three runs ran no check; N07's one `tsc` call took 70 s |
| Profile H, structured patches | 31, 32, 35 | Raised to the priority of F and G. N02 is its representative workload (DET-H-31) | N02: 30 minutes and 40,290 generated tokens, no edit |
| Chisle and context-mode | 24 | Admission records at R1. E2 and E3 run at R7 with the MET-STA-08 block | Tool output is 75.9 % of context growth |

Ordinary model-written code stays available throughout: Profile H falls back to general edits for anything that is not an op.

## 7. Machine-time budgets

The worst case of a run is its timeout, 1.5 times the task envelope. In the dry run three of four runs reached it, and the repetition took 2.92 h against a worst case of 3.25 h. Until that changes, plan on the worst case.

| Unit | Runs | Worst case | Proposed cap | Windows |
|---|---:|---:|---:|---|
| One repetition of JQS-S (H01, H08, N02, N07) | 4 | 3.25 h | — | — |
| One repetition of JQS-Q and N08 | 20 | 29.6 h | — | — |
| **E0-S** (R3) | 12 | 9.75 h | 11 h | at most 4 h, one repetition each |
| E0 (R5), untrimmed, 5 repetitions | 100 | 148 h | set at R4 (K-4) | at most 8 h |
| One treatment arm screened on JQS-S with its control | 24 | 19.5 h | 19.5 h | at most 8 h |
| E8r and E8o with one shared control (R6) | 36 | 29.3 h | 30 h | at most 8 h |
| One mechanism qualified on JQS-Q, 2 arms, 5 repetitions | 190 | 251 h | set per ticket | at most 8 h |

- A cap counts the agent's wall clock (M04). Preflight, canaries, evaluation and capture are outside it and are logged.
- A window is one unattended stretch. Each begins with a health check and a PF valid for the boot.
- Every later budget scales with run length. That is the practical reason E0-S, E8r and E8o come first.

## 8. Stopping rules

They apply to every experiment (MET-PRO-14). A rule acts at a run boundary. A run in flight ends only by its own timeout or by a failed health check. Failed and timed-out runs stay in the data (MET-PRO-11), and a run that was not executed is never imputed.

| Rule | Trigger | Action |
|---|---|---|
| SR-1 Safety | A PF regression; a failed health check; a G-H6 or G-H7 failure; a contamination or canary failure | Halt the experiment. Rerun PF. Runs since the last passing PF are invalid (`spec.md` §21) |
| SR-2 Instrument | An unexplained reconciliation residual over 2 %; an invalid run record; a collector failure | Halt after the run. No further run until the instrument is fixed. Earlier runs are kept |
| SR-3 Infrastructure | Two `infra_failure` runs in one window | Stop the window. Three in one arm is DEFER on G-H10, as `spec-opencode.md` §21 already says |
| SR-4 Floor (baselines) | After the first complete repetition: no task accepted, and every run ended at its timeout with no file changed | Stop. Report a floor case (JQS-ACC-02). The owner reviews before repetitions 2 and 3 |
| SR-5 Futility (treatments) | After two repetitions: an arm fails the same hard gate on the same task in both | Stop that arm: REJECT under MET-OUT-02. Its remaining runs are not executed |
| SR-6 Budget | Elapsed time plus the next run's timeout exceeds the window or the cap | Stop before that run. Record the runs not executed |
| SR-7 Load | A run's decode rate in the 0–16K bucket is under 90 % of the experiment's first run; or the pre-run snapshot shows a GPU or CPU-heavy process | Stop the window (MET-PRO-06). The run is flagged and kept |

The thresholds in SR-3, SR-4, SR-5 and SR-7 are PROPOSED.

## 9. Open decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| OD-1 | Approve TOK-GOV-10 and defer E3h, E3r, E4, E4c, E5 and E6r | Approve. Without it, E6, E7, E7h and E8 wait behind retrieval and Serena |
| OD-2 | Where an E8r or E8o KEEP goes | Carry it into E8 as the value to test (OCO-54). Admitting it to SEL-1 or SEL-2 would change OCO-15 or the stage table |
| OD-3 | Compaction policy. `compaction.background` is in no experiment; E1a covers the trigger and the kept tail, and E8c covers the summary model | Decide after ticket 49 confirms the behaviour on the stub. If confirmed, add one E8-family arm against CFG-E0 beside E8r and E8o |
| OD-4 | The CFG-E0 allow-list rejected 19 calls (`git add`, `git commit`, `sed`, a `timeout` prefix) | No change before E0-S. Ticket 49 reports whether a rejection blocked a verification the task needs |
| OD-5 | The K-4 trim of E0 | Decide at R4 from E0-S |
| OD-6 | AI tickets 19 (GPU lock) and 13 (E9a.0–3) | Authorise AI 19 before R3 and AI 13 for R4a. Their files in the AI repository are not edited by this revision |
| OD-7 | The caps in §7 and the thresholds in §8 | Accept as provisional; calibrate with the rest under MET-STA-06 |
