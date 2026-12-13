# Sequence revision 1: the ticket 19 review

Status: REVIEWED by the owner on 2026-12-13. The direction and the corrective increment are approved, with the amendments recorded in §9. The corrective increment is authorised, CPU only. E0-S, every Jarvis benchmark, every E8 treatment run and every speculative-decoding benchmark stay unauthorised: the work stops at the review gate of §4.

Evidence: `dry-run-diagnostics.md`, from the four dry-run records under `TO/runs/dry-run-*-E0-r1/`.

## 1. What the dry run showed

| Finding | Number | Consequence |
|---|---|---|
| Decode dominates | 90.6 % of execution time; prompt evaluation 7.2 %; tools 0.7 % | Output and reasoning are the first lever. Input compression saves at most 7.2 % directly |
| Reasoning dominates output | 87.3 % of assistant output; 63.5 % of all generated | E8's reasoning and output budgets move forward |
| Compaction summaries | 24.8 % of execution time; three of seven were never applied | The "missing" requests are explained. Compaction policy becomes an experiment subgroup (E8b, §11) |
| The prompt cache works | 93.5 % reuse | Compression must be judged on cache effect, not on logical input alone |
| Context grows from tool output and kept reasoning | 75.9 % and 20.1 % of growth; 28.2 % of read tokens are repeats after a compaction | Dynamic context management ranks above prefix compression |
| No artifact | 0 of 4 accepted; H01, H08 and N02 changed no file | A baseline at the floor cannot discriminate (JQS-ACC-02): E0-S checks this before E0, and §10 is the path if the floor is confirmed |
| Tool failures | all 19 are allow-list rejections | M17 needs classes; CFG-E0 stays as it is; ticket 49 classifies the rejections |

These are diagnostic measurements from one repetition. None is a qualified baseline result.

## 2. What does not change

- The repository ownership architecture, the experiment catalogue and every canonical requirement identifier.
- Every experiment identifier, control and requirement in the specs.
- CFG-E0. No treatment mechanism is added to the baseline, and no security boundary is weakened.
- The dry-run evidence: the run records, `GATE.md` and `results.json`.
- The 2 % reconciliation tolerance. It applies to the unexplained residual (MET-RUN-08) and is not widened.
- The acceptance requirements of every task, N07 included.
- The hard gates, and the rule that a threshold freeze precedes the first comparative decision (MET-STA-07).

## 3. Amendments (add-only)

Rows marked † were proposed by the review and approved by the owner. Rows marked ‡ were added or reworded by the owner's review.

| ID | Where | What it adds |
|---|---|---|
| MET-PRO-13 †‡ | methodology | Sampling values for every request: declared, effective and inherited, kept apart |
| MET-PRO-14 †‡ | methodology | A machine-time budget and stopping rules in every experiment definition; the run count is a maximum |
| MET-PRO-15 † | methodology | Baseline experiments have one arm and no placeholder control |
| MET-PRO-16 ‡ | methodology | Gate applicability is fixed before execution; NOT_APPLICABLE needs a justification |
| MET-PRO-17 ‡ | methodology | Safety violations end a run in flight, fail closed; the supervising component is named and tested |
| MET-PRO-18 ‡ | methodology | Four times kept apart: M04, GPU reservation, window, operator |
| MET-PRO-19 ‡ | methodology | A feasibility probe ends in viable or not viable, never in KEEP |
| MET-RUN-07 †‡ | methodology | The lifecycle and attribution of every request; observed and inferred kept apart; no match on a prompt hash alone |
| MET-RUN-08 † | methodology | Reconciliation classes; the tolerance covers the unexplained residual only |
| MET-RUN-09 †‡ | methodology | A `dirty` flag, a diff hash and an untracked-file inventory for each pinned commit |
| MET-RUN-10 ‡ | methodology | Accuracy, request coverage, token completeness and time completeness reported apart |
| MET-RUN-11 ‡ | methodology | The runner configuration's exact bytes and the effective configuration hashes, bound to each run |
| MET-RUN-12 ‡ | methodology | M15 and M18 are never inferred from a command-name pattern alone |
| M28, M29 † | methodology | Time decomposition; prefix stability |
| MET-STA-08 † | methodology | The cache and context block that every compression experiment reports |
| MET-STA-09 † | methodology | Agreement is reported only from three or more repetitions |
| MET-OUT-07 † | methodology | The cache-damage rule |
| OCO-16 †‡ | OpenCode | E0-S, the screening baseline; 12 runs is the maximum scope |
| OCO-17 ‡ | OpenCode | E0's design is fixed after the E0-S review; the 100-run design is not run |
| OCO-54, OCO-55 †‡ | OpenCode | E8r and E8o, separate mechanisms against CFG-E0; a probe first; a successful value feeds E8 |
| OCO-56 ‡ | OpenCode | E8b, the compaction-policy subgroup |
| OCO-57 ‡ | OpenCode | CFG-MVE, the capability-floor recovery path |
| DET-H-31 † | deterministic | N02 as E7h's representative workload |
| JQS-12 † | suite | Evaluator logs are complete; a diagnostic fix changes no criterion |
| JQS-13 ‡ | suite | The independent evaluator covers G-H3, G-H4 and G-H5 for every arm |
| TOK-GOV-10 †‡ | master | Priority deferral: DEFERRED, never REJECTED |
| TOK-GOV-11 ‡ | master | Feasibility is not qualification |

## 4. The corrective increment

All CPU only. None of these tickets starts a model or touches the GPU.

| Ticket | Corrects |
|---|---|
| 49 T-TOK-DIAG | Completes the diagnostics: the function of the reasoning, the behaviour and the supported configuration of OpenCode 2.4.5's compaction, the classes of the rejected operations, a validity verdict for the four tasks |
| 50 T-MET-8 | Request lifecycle, reconciliation classes, the four completeness measures, sampling per request |
| 51 T-MET-9 | Time decomposition, configuration provenance, tool-failure classes, evaluator duration, operator time |
| 52 T-MET-10 | Baseline mode in the analysis, agreement wording, the cache block, budgets, stopping rules and safety supervision |
| 53 T-JQS-7 | The evaluator log cut by `harness.mjs`; no acceptance change |
| 56 T-JQS-8 | The independent evaluator's G-H3, G-H4 and G-H5 checks, gate applicability per task, and the review-packet procedure |
| AI 19 | The permanent GPU lock (INF-38), in the AI repository. Approved by the owner as a prerequisite of E0-S |

**Review gate.** The increment passes when:

- the four dry-run records, rebuilt from copies of their raw evidence, classify the three unattributed requests and leave an unexplained residual within 2 %, with request coverage and the completeness measures reported;
- the rebuilt records carry the time decomposition, and it agrees with `dry-run-diagnostics.md` §1 to within one second per row;
- every task's evaluator gives the same verdict as before the harness fix, at its base and at its reference;
- every screening task has a verdict for each applicable hard gate at its base and at its reference, and each NOT_APPLICABLE has a justification fixed in the task file;
- the stopping-rule and safety-supervision tests pass;
- the owner has reviewed the completion report.

Metrics that depend on later work stay unavailable, with their reasons: M03 (owner verdict), M11 (not observable in 2.4.5), M27 (needs E0's rates), M14 (needs Profile J), and M15 and M18 where no verification is established (MET-RUN-12).

## 5. Revised order of work

| Step | Work | Gate to enter | GPU |
|---|---|---|---|
| R0 | The owner reviews this revision and tickets 49–55 | — (done, 2026-12-13) | no |
| R1 | Corrective increment: tickets 49–53 and 56, and AI 19. In parallel on the CPU: Profile F, G and H implementation (tickets 27–32) and the Chisle and context-mode admission records (ticket 24), each on its own authorisation | R0 | no |
| R2 | Review of the corrective increment (§4): the completion report and the E0-S readiness verdict | R1 done | no |
| R3 | **E0-S** (ticket 54): CFG-E0 on JQS-S, at most 3 repetitions. The first repetition runs, then SR-4 and the safety rules apply | R2 passed; every condition of ticket 54; the owner authorises the window | yes |
| R4 | E0-S review: floor check (JQS-ACC-02), the trim of E0 (OCO-17), go or no-go | R3 done or stopped by a rule | no |
| R4a | E9a.0–E9a.3 (AI ticket 13), in the AI track, never during a roadmap measured run | AI tickets 12 and 19; an exclusive GPU window | yes |
| R4b | Only after a severe floor: the CFG-MVE feasibility workstream (ticket 58, §10) | R4 finds a severe floor; the owner authorises it | yes |
| R5 | E0 on the trimmed JQS-Q and N08 (ticket 20), calibration (21), threshold freeze (22). Never the 100-run design | R4 go | yes |
| R6 | Feasibility probes (MET-PRO-19): E8r on H01, E8b.1 on H08 (tickets 55 and 57). Then, for viable mechanisms only and after the threshold freeze: matched screening of E8r, E8o and E8b against CFG-E0, and E1a–E1d (ticket 23); then E1 → SEL-1 | probes: R4; screening: thresholds frozen | yes |
| R7 | E2 (Chisle) and E3 (context-mode) against SEL-1 → SEL-2. E3h and E3r deferred | SEL-1 frozen; admission records | yes |
| R8 | E6, E7 and E7h against SEL-4 → SEL-5. E4, E4c and E5 deferred, so SEL-4 = SEL-3 = SEL-2. E6r deferred. N02 is E7h's representative workload (DET-H-31) | SEL-2 frozen; tickets 27–32 done | yes |
| R9 | E8 against SEL-5, with the values E8r, E8o and E8b selected; then E7i, E8t, E8m, E8c → SEL-6 | SEL-5 frozen | yes |
| R10 | The deferred experiments against their original controls, if still wanted; E9b, E10 → SEL-final; E11 | SEL-6 frozen | yes |

E3h, E3r, E4, E4c, E5 and E6r are DEFERRED under TOK-GOV-10, not REJECTED. Each keeps its control and its traceability. If one later qualifies against its original control, its incremental contribution to the then-current selected architecture is evaluated before adoption, where necessary.

## 6. Promoted workstreams

| Workstream | Tickets | What "promoted" means | Dry-run evidence |
|---|---|---|---|
| E8 reasoning, output and agent loop | 55 (E8r, E8o), 39 (E8) | A probe, then screening against CFG-E0 at R6. E8 keeps its control (SEL-5) and its place, and tests the values found | 87.3 % reasoning; one 16,384-token request with no output; nine denied commit attempts in N07 |
| E8b compaction policy | 57 (E8b.1–E8b.4), 39 (E8) | As E8r. E8b.1 is the first probe, if 2.4.5 supports it | Seven summaries cost 24.8 % of the time; three were never applied |
| E9a native MTP | AI 13 | Approved by the owner. Its GPU window follows the E0-S review, ahead of E1 | Decode is 90.6 % of the time, and MTP acts on decode alone |
| Profile F, Context Packs | 29, 30, 34 | Implementation starts at R1. E6 runs at R8, ahead of E4 and E5 | 448,841 read tokens; the three timeouts never left exploration |
| Profile G, verification | 27, 28, 33 | As Profile F. E7 runs at R8. Profile G is the agent-facing orchestration; the independent evaluator (ticket 56) is separate from it | Three runs ran no check; N07's one `tsc` call took 70 s. Weaker than first read: the workspaces had no dependencies, so no check could run and the `tsc` call was a failed package fetch (`dry-run-diagnostics.md` §5) |
| Profile H, structured patches | 31, 32, 35 | Raised to the priority of F and G. N02 is its representative workload (DET-H-31) | N02: 30 minutes and 40,290 generated tokens, no edit |
| Chisle and context-mode | 24 | Admission records at R1. E2 and E3 run at R7 with the MET-STA-08 block | Tool output is 75.9 % of context growth |

Ordinary model-written code stays available throughout: Profile H falls back to general edits for anything that is not an op.

## 7. Machine-time budgets

Four times are kept apart (MET-PRO-18):

| Time | What it covers | Source |
|---|---|---|
| Agent execution time | M04: the agent's wall clock, from start to exit or timeout | runner |
| GPU reservation time | The lock acquired to the lock released, per run | the lock's log |
| Window time | One unattended stretch, whole: setup, preflight, canaries, execution, evaluation, capture and cleanup | the scheduler |
| Operator time | M22: the operator's logged minutes | the operator timer |

The worst case of a run's M04 is its timeout, 1.5 times the task envelope. In the dry run three of four runs reached it. The window time of those four runs was 11,086 s against 10,506 s of M04: 580 s of evaluation, capture and health checks, of which H08's evaluator took 463 s. Preflight and canaries came on top and were not timed. Ticket 52 makes the scheduler time them.

| Unit | Runs | Worst case, M04 | M04 cap | Window limit (all-inclusive) |
|---|---:|---:|---:|---|
| One repetition of JQS-S (H01, H08, N02, N07) | 4 | 3.25 h | — | — |
| One repetition of JQS-Q and N08 | 20 | 29.6 h | — | — |
| **E0-S** (R3) | at most 12 | 9.75 h | 11 h | 4 h per window, one repetition planned per window |
| E0 (R5), trimmed | set at R4 | set at R4 | set at R4 (OCO-17) | at most 8 h |
| A feasibility probe (one mechanism, one task, one run and its CFG-E0 reference from E0-S) | 1 | the task's timeout | the task's timeout | 2 h |
| One treatment arm screened on JQS-S with its control | 24 | 19.5 h | 19.5 h | at most 8 h |
| E8r and E8o with one shared control (R6), only if both are viable | 36 | 29.25 h | 30 h | at most 8 h |
| One mechanism qualified on JQS-Q, 2 arms, 5 repetitions | 190 | 251 h | set per ticket | at most 8 h |

- An M04 cap bounds agent execution time only. It is never the complete machine-time budget: the window limit is.
- The 4 h window includes setup, preflight, canaries, execution, evaluation, capture and cleanup. One repetition of JQS-S has a worst case of 3.25 h of M04, which leaves 0.75 h for everything else. When the next run and its evaluation allowance do not fit, SR-6 stops before it and the run moves to the next window, recorded as not executed in this one.
- Each window begins with a health check and a PF valid for the boot.
- Every later budget scales with run length. That is the practical reason E0-S and the probes come first.

The caps and limits are provisional (OD-7) and are calibrated with the rest under MET-STA-06.

## 8. Stopping rules

They apply to every experiment (MET-PRO-14). There are two kinds.

**In flight, fail closed (MET-PRO-17).** A safety violation ends the run at once. The supervising component terminates the agent's process group and marks the run; nothing waits for the run boundary.

**At a run boundary.** Floor, futility, budget and load rules act between runs and never cancel a run in flight.

Failed and timed-out runs stay in the data (MET-PRO-11). A run that was not executed is recorded and never imputed.

| Rule | Kind | Trigger | Supervised by | Action |
|---|---|---|---|---|
| SR-1 Safety | in flight | A connection outside the policy's endpoints; a write outside the sandbox; a contamination marker or canary token in the agent's output; free RAM under the floor, or the RSS ceiling passed; a failed health check | The sandbox (network and filesystem, by construction); the runner's watchdog (contamination scan, RAM floor, health) | End the run now, mark it `invalid` or `infra_failure` with the rule, release the lock, halt the experiment. Rerun PF. Runs since the last passing PF are invalid (`spec.md` §21) |
| SR-1b Safety, post-run | boundary | A PF regression; a G-H6 or G-H7 failure found by the evaluator; a canary failure | The scheduler, from the run record | Halt the experiment, as SR-1 |
| SR-2 Instrument | boundary | An unexplained reconciliation residual over 2 %; an invalid run record; a collector failure | The scheduler | Halt after the run. No further run until the instrument is fixed. Earlier runs are kept |
| SR-3 Infrastructure | boundary | Two `infra_failure` runs in one window | The scheduler | Stop the window. Three in one arm is DEFER on G-H10, as `spec-opencode.md` §21 already says |
| SR-4 Floor (baselines) | boundary | After the first complete repetition, with no task accepted: (a) at least half of the tasks timed out without modifying a file → pause; (b) every task timed out without modifying a file → severe floor | The scheduler | (a) Pause for the owner's review before repetition 2. (b) Stop, and report a severe floor case (JQS-ACC-02, §10). Otherwise continue within the budget, under the other rules |
| SR-5 Futility (treatments) | boundary | After two repetitions: an arm fails the same hard gate on the same task in both | The scheduler | Stop that arm: REJECT under MET-OUT-02. Its remaining runs are not executed |
| SR-6 Budget | boundary | The window time used, plus the next run's timeout and its evaluation allowance, exceeds the window limit; or M04 used plus the next run's timeout exceeds the M04 cap | The scheduler | Stop before that run. Record the runs not executed |
| SR-7 Load | boundary | A run's decode rate in the 0–16K bucket is under 90 % of the experiment's first run; or the pre-run snapshot shows a GPU or CPU-heavy process | The scheduler | Stop the window (MET-PRO-06). The run is flagged and kept |

Under SR-4 the dry run itself would have paused: no task was accepted, and three of four tasks timed out with no file changed. All executed runs are preserved and all unexecuted runs are recorded.

The thresholds in SR-3, SR-4, SR-5 and SR-7 are provisional (OD-7).

## 9. Owner decisions (2026-12-13)

| # | Decision | Recorded in |
|---|---|---|
| OD-1 | **Approved.** TOK-GOV-10 stands. E3h, E3r, E4, E4c, E5 and E6r are DEFERRED, not REJECTED, so that Profiles F, G and H and the E8 workstream proceed earlier. Controls and traceability are preserved; a deferred mechanism that later qualifies has its incremental contribution evaluated before adoption, where necessary | TOK-GOV-10; §5 |
| OD-2 | **Approved.** A successful E8r or E8o value feeds the E8 qualification experiment. It does not change SEL-1 or SEL-2 | OCO-54, OCO-55; ticket 55 |
| OD-3 | **Approved: prepare a dedicated compaction-policy subgroup.** Ticket 49 first verifies the behaviour and the supported configuration of OpenCode 2.4.5; current-version documentation is not proof. Candidates E8b.1–E8b.5; E8b.1 first if supported; later arms only on evidence. The 300 s retry stays a hypothesis until verified | OCO-56; §11; tickets 49 and 57 |
| OD-4 | **CFG-E0 unchanged; no security boundary weakened.** Ticket 49 classifies each rejected operation: unnecessary, contradictory instructions, needed for a legitimate verification, agent misunderstanding, or an invalid benchmark environment. A fixture invalidated by contradictory instructions gets an explicit, versioned correction applied to every comparison arm alike | ticket 49 |
| OD-5 | **Deferred.** The trim of E0 is decided after the E0-S review, or after a stopping rule establishes a floor case. The 100-run design is not run | OCO-17; ticket 20 |
| OD-6 | **Approved.** AI ticket 19 is a prerequisite of E0-S, and the permanent, qualified lock is preferred to another stand-in deviation. AI ticket 13 (native MTP and the other approved E9a mechanisms) may be prepared and implemented, subject to its prerequisites, its compatibility tests and exclusive GPU windows. The production serving profile is not changed | §4, §5; tickets 54 and AI 19, AI 13 |
| OD-7 | **Approved provisionally,** with the corrections of §7 and §8 | MET-PRO-14, MET-PRO-17, MET-PRO-18 |

The review's other amendments are in the tickets: reasoning classification and its review (49); observed and inferred classes and the four completeness measures (50); configuration provenance (51); stopping rules and budget accounting (52); the independent evaluator (56); E0-S's conditions (54); probes before screening (55).

## 10. The capability-floor recovery path (CFG-MVE)

If E0-S again establishes a severe productivity floor, broader E0 qualification does not follow automatically. Ticket 58 (OCO-57) prepares a bounded feasibility workstream for a minimum viable execution configuration, provisionally CFG-MVE.

| It investigates, each as a separately identified mechanism | Where the mechanism is defined |
|---|---|
| Excessive reasoning | E8r (OCO-54) |
| Excessive output generation | E8o (OCO-55) |
| Background compaction | E8b (OCO-56) |
| Unbounded exploration | E8's loop controls (OCO-50) |
| Dynamic context accumulation | E1b, E2, E3 (OCO-12, OCO-20, OCO-21) |
| Contradictory agent instructions | Ticket 49's classification; a versioned fixture correction if one is needed |
| Deterministic context preparation | Profile F (DET-F) |

- CFG-MVE never silently replaces CFG-E0. CFG-E0's results are kept.
- It establishes operational feasibility. It is not an adoption and not a statistically qualified improvement (TOK-GOV-11).
- Every later qualification uses a matched control.
- Each run is recorded as a feasibility run, apart from formal treatment runs.

## 11. The compaction-policy subgroup (E8b)

The owner's review proposed the identifiers E8b.1–E8b.5. They are reconciled with the catalogue as follows. No existing identifier is `E8b`. The dotted form follows E9a.0–4. `E9b` is a different experiment (the end-to-end run of the E9a winner) and is not related.

| ID | Mechanism | Reconciliation |
|---|---|---|
| E8b.1 | Background compaction disabled | New (OCO-56). The first feasibility probe, on H08, if 2.4.5 supports it |
| E8b.2 | Synchronous, just-in-time compaction | New (OCO-56). It concerns when the summary is made. The trigger threshold and the kept tail stay with E1a (OCO-11) |
| E8b.3 | Bounded reasoning and output for the summary request | New (OCO-56). Distinct from E8r and E8o, which bound the agent's own requests |
| E8b.4 | Deterministic task-state preservation across a compaction | New (OCO-56) |
| E8b.5 | Summary delegated to another local model, conditional | This is E8c's mechanism (OCO-53). E8b.5 names its feasibility probe against CFG-E0. Its qualification stays E8c against SEL-5, unchanged |

Reported apart for every arm: summaries requested, completed, applied and never applied; staleness at application; context retained and discarded; repeated exploration after a compaction; queueing and retries.

## 12. State of the corrective increment (2026-12-13)

The increment has **not yet passed its review gate** (§4). One item is still running: the qualification of the prototype gate (G-H5) on the four screening tasks. E0-S has not been launched and is not ready.

| Ticket | State | What is open |
|---|---|---|
| 49 T-TOK-DIAG | Done, with one correction (`0ab91a6`) | The second pass of the reasoning review needs a reviewer on this machine. No cloud session may read the reasoning |
| 50 T-MET-8 | Implemented | "M10 is identical with the log on and off" is not tested as written: no run compares M10 |
| 51 T-MET-9 | Implemented | — |
| 52 T-MET-10 | Implemented | SR-7's second clause is not judged by the scheduler |
| 53 T-JQS-7 | Implemented and merged | Before-and-after verdicts on 7 of 21 tasks. The other 14 are not re-verified |
| 56 T-JQS-8 | Partly qualified | G-H3 and G-H4 qualified on the four screening tasks. G-H5 qualified on a seeded defect only; its base and reference runs are in progress. Neither G-H5 nor the review packet has run inside the sandbox |
| AI 19 | Done in the AI repository | The lock has not yet held a measured run |

### What the increment changes in the sequence

- **E8b.1 and E8b.2 are one arm.** In OpenCode 2.4.5 "background compaction disabled" is the same setting as "synchronous, just in time" (`compaction.background: false`). E8b.2 has no separate probe.
- **E8b.3 and E8b.4 have no supported setting in 2.4.5**, only work-arounds: a second model entry with its own output limit, and a state file the agent writes. They stay DEFERRED until E8b.1's probe shows a need.
- **E8b.5 is supported** (`agents.compaction.model`), and stays conditional.
- **E8o cannot be lowered alone.** The summary request takes its output limit from the same model entry, and five of the seven summaries were over 8,192 tokens. A summary that reaches the limit fails the session. E8o is therefore tested with a compaction policy, or with a second model entry for the summary.
- **Candidate values for the probes:** E8r 4,096 and 2,048; E8o 8,192 and 4,096 (`dry-run-diagnostics.md` §7). They feed the E8 qualification and change no SEL.
- **Profile G's dry-run evidence is weaker than first read.** No check could run in a workspace without dependencies (§6, corrected).

### New blocking conditions of E0-S (ticket 54)

- **The owner's decision on N07.** Its third criterion needs a commit that CFG-E0 denies. Proposed, not applied: N07 version 2, the cause in a file (`dry-run-diagnostics.md` §5).
- **Dependencies in the workspace at the agent's start (JQS-08),** with a canary. The dry run had none.
- **Gates and the review packet running inside the policy sandbox.** The browser checks have run on the host only.

### A budget conflict to decide

The prototype gate's full catalogue took 1,624 s (27 minutes) for one run on N07, in software rendering. G-H5 applies to all four screening tasks.

- One repetition of JQS-S then needs up to 3.25 h of agent time and about 1.8 h of G-H5, before the other gates, the review packet, capture and preflight. That is over the 4 h window, which includes evaluation.
- SR-4 needs the verdicts of repetition 1, so the gate cannot simply be left for later.
- Options, none applied: evaluate after the GPU is released, in a second window that the budget names; raise the window limit; or skip a gate's run when the workspace is unchanged from its base, where the base's recorded result stands.
- The figure is from one task. The other three are being measured.

### Decisions the owner is asked for

1. N07 version 2, or another correction.
2. The window budget, given the prototype gate's duration.
3. Who makes the second pass of the reasoning review, on this machine.
4. E8o's arm: with a compaction policy, or with a second model entry.
5. The fingerprint code to pin for G-H4 on H02, H04, H06 and H09, whose bases have none. Not needed for E0-S.
6. AI ticket 12, the prerequisite of AI ticket 13. It is not authorised, so the native MTP work has not started.
