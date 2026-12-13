# Spec: experimental methodology

Status: draft for the readiness review (2026-12-12). Owner: roadmap (moves with `agentkit/` on extraction). Prefix: **MET**. Parent: `spec.md`.
Generic by design. Jarvis-specific content belongs in `spec-jarvis-suite.md`, not here.

## 1. Purpose and scope

This spec defines how any agentic-engineering mechanism is measured, compared and decided. It covers:

- the protocol;
- contamination controls;
- the task schema;
- the metric catalogue;
- the run record;
- adoption gates and outcomes;
- statistics;
- cohorts.

It applies to every experiment in `spec.md` §9 and to later projects that reuse agentkit.

## 2. Problem statement

The research protocol (`research.md` §4) has three weaknesses:

- it keeps a tool on input tokens alone;
- it uses one task and three runs;
- it has no contamination control.

Separately, decode, not prefill, dominates time on this hardware (C-2). Tool-native "savings" counters count bytes, not model tokens.

## 3. Existing implementation and measured baseline

These pieces are reused:

- `research.md` §4: triage gates and capture commands.
- `AI:benchmarks/2026-12-09-model-compare/run-one.sh` and `score.py`: wall time, suite result, mutation check, tool calls, tokens.
- `AI:tools/token-ledger.py`: the server-side token truth.
- The GATE.md convention.

OpenCode 2.4.5 offers `opencode stats --json --tools --cost`, `opencode session export`, and the SQLite store at `~/.local/share/opencode/opencode.db`, whose rows carry tokens. CodeBurn says it reads that store; this is UNVERIFIED locally (C-17).

## 4. Source-of-truth references

Phase 0 §3 for rates. Brief §12–§13 (as amended) for metrics and gates. ADR 0006 for evidence rules.

## 5. Architectural context

```text
experiment def + manifests ─▶ runner (LC-2) ─▶ isolated clone + profile + netns
                                   │                  │
                                   │          OpenCode session ─▶ llama service (journald)
                                   ▼                  ▼
                            evaluator (held-out) ◀── artefacts
                                   ▼
                            collectors (LC-1) ─▶ run.json ─▶ results.json ─▶ GATE.md
```

## 6. Functional requirements

### 6.1 Protocol (MET-PRO)

| ID | Requirement |
|---|---|
| MET-PRO-01 | A run is one attempt at one task under one manifest. It starts from a fresh isolated clone and ends in success, failure, timeout or cancellation. |
| MET-PRO-02 | An experiment compares one treatment manifest with one control manifest on a declared task set, repeated as MET-STA requires. |
| MET-PRO-03 | Each experiment definition is a schema-validated file, committed before its first run, with these fields: `id`; `hypothesis`; `control_manifest`; `treatment_manifest`; `task_set`; `repetitions`; `cache_mode` (`cold`, `warm` or `session_switch`); `primary_metrics`; `applicable_gates`; `cohort` (`local` or `cloud`); `requirement_ids`. |
| MET-PRO-04 | Arms are interleaved (ABBA…) rather than run in blocks, so that drift in thermal state, cache or load falls on both arms. |
| MET-PRO-05 | **Cache modes.** `cold`: the llama service is restarted, which empties the host prompt cache. `warm`: the same task prefix ran within the last N minutes, with N stated in the experiment. `session_switch`: another session ran in between. Every experiment declares its mode. Mechanisms that change the prompt prefix (E1c, E3h, E6) are measured both cold and warm. |
| MET-PRO-06 | Concurrent load is controlled: no other user workload runs during a run, and a pre-run snapshot of background processes goes into the run record. |
| MET-PRO-07 | Sampling parameters are pinned in the profile, and the run record stores the values actually sent, as seen in the llama request logs. Where OpenCode prevents pinning, the limitation is recorded. |
| MET-PRO-08 | **Human review.** A task with visual acceptance produces a review packet (captures, contact sheet, check report) and stays at `visual_review: PENDING` until the owner records a verdict. A pending run counts as neither accepted nor failed. |
| MET-PRO-09 | Every run ends with the evaluator: held-out acceptance tests, scope check, protected-file check and asset-contract check. The model never sees the evaluator output of its own run. |
| MET-PRO-10 | Preflight PF (TOK-SEC-01) must pass in the same boot and with the same tool versions as the runs it covers. |
| MET-PRO-11 | **Failure-aware accounting.** Failed, timed-out and infra-failed runs stay in the data, and their time and tokens count toward the cost per accepted artifact. |
| MET-PRO-12 | Screening uses the screening suite (JQS-S). A mechanism whose screening result is KEEP or CONDITIONAL then runs on the qualification suite (JQS-Q), which includes task classes that screening did not, before its outcome is final. |
| MET-PRO-13 | **Sampling per request** (Revision 1, owner review 2026-12-13). The run record stores the sampling values of every model request: each distinct set of values and the number of requests that used it, taken from a log of the requests as sent. It keeps three things apart: the values a request declares in its body; the effective values the runtime reports for it; and the defaults a request inherits because it declares nothing (the serving profile's or the runtime's). A value known from one of these only is recorded under that heading, never promoted to another. Values read from the last request only are recorded with that limitation and do not satisfy MET-PRO-07. |
| MET-PRO-14 | **Machine-time budget and stopping rules** (Revision 1, owner review 2026-12-13; thresholds provisional). Every experiment definition declares a machine-time budget (MET-PRO-18) and its stopping rules by ID. The worst case is the sum of its runs' timeouts; the budget is a cap at or below it. A statistical, futility, floor or budget rule stops the experiment only at a run boundary. A safety rule is different: MET-PRO-17. Each stop, and each run not executed, is written to the GATE file with the rule that caused it. Runs not executed are never imputed, and MET-PRO-11 holds for the runs that were. The declared number of runs is the maximum planned scope, not an obligation to complete every repetition. |
| MET-PRO-15 | **Baseline experiments** (Revision 1, owner review 2026-12-13). A baseline (E0, E0-S) has one arm and no control. Its definition declares `control_manifest: null`. Its analysis reports the arm's distribution with no comparative statistic and no outcome. A placeholder arm is not used. |
| MET-PRO-16 | **Gate applicability is fixed before execution** (Revision 1, owner review 2026-12-13). For each task, every hard gate is declared `applicable` or `not_applicable` in the task or experiment definition, with a written justification for each `not_applicable`, before the experiment's first run. A gate's applicability never changes after a run has started. An applicable hard gate with no verdict is UNAVAILABLE, which is not a pass: it blocks a baseline from starting when it is known beforehand, and blocks KEEP afterwards. |
| MET-PRO-17 | **Safety supervision in flight** (Revision 1, owner review 2026-12-13). Security, contamination and resource violations detected during a run end that run at once and fail closed; they do not wait for the run boundary. The experiment definition names the component that supervises each condition (the sandbox, the runner's watchdog, the sampler, the health hook), and a test shows that the component terminates the agent's process group and marks the run. Statistical futility and ordinary budget stopping stay run-boundary decisions (MET-PRO-14). |
| MET-PRO-18 | **Budget accounting** (Revision 1, owner review 2026-12-13). Four times are recorded apart for every run and every window: agent execution time (M04); GPU reservation time (lock acquired to lock released); total experimental window time (setup, preflight, canaries, execution, evaluation, capture and cleanup); and operator time (M22). A window limit bounds the total window time. A cap on M04 alone is named as such and is never described as the complete machine-time budget. |
| MET-PRO-19 | **Feasibility probes** (Revision 1, owner review 2026-12-13). A feasibility probe shows that a mechanism can run on the qualified configuration and has the intended effect on a targeted task. It is declared as a probe before it runs, has its own bounded budget, and ends with `viable` or `not viable`, never with an outcome of MET-OUT-01…05. Only operationally viable mechanisms go on to matched comparative screening (MET-PRO-12), and the threshold freeze (MET-STA-07) still precedes the first comparative decision. |
| MET-PRO-20 | **E11, the integrated experiment.** `SEL-final` is compared with `CFG-E0` on the full qualification suite, at promotion-level repetitions. The interaction analysis compares the combined gain with the sum of the individual gains measured on the same task subset. If the combined gain is below 70% of that sum (PROPOSED), it is reported as an interaction, and a leave-one-out arm for each suspected mechanism isolates the responsible pair. |

### 6.2 Contamination controls (MET-CON)

| ID | Requirement |
|---|---|
| MET-CON-01 | **Clone.** The run clone is made from `git archive <base_commit>` into an empty directory, then `git init` with one commit. It has no remotes, no reflog and no objects beyond the base. |
| MET-CON-02 | **Indexes.** The runner builds code indexes inside the clone at the base commit (graphify, xerj, CodeGraph, Serena caches, Repomix output). Indexes from the live checkout are never mounted. |
| MET-CON-03 | **Session memory.** The claude-mem plugin and MCP are absent. The OpenCode data directory is local to the run (a fresh `XDG_DATA_HOME`). No `AGENTS.md` or skill text names a solution. |
| MET-CON-04 | **Isolation.** The filesystem and network isolation of TOK-SEC-02 and TOK-SEC-03 apply. Sibling checkouts, `~/.claude*` and the fixtures branch are unreadable. |
| MET-CON-05 | **Held-out fixtures.** They live on the local-only branch `token-optimisation/fixtures`, which is never pushed (R-4). Branch locality is not isolation: the execution environment makes them unreachable to the agent (TOK-SEC-14). They are checked out only into the evaluator's own directory, outside the agent's sandbox, only after the agent process has exited, and are hashed in the task definition. |
| MET-CON-06 | **Prompt scan.** Before a run, the task prompt and Context Pack are scanned for fixture strings (exact matches against fixture hashes and identifying substrings). A match invalidates the task configuration. |
| MET-CON-07 | **Canary.** Each runner release is tested by planting a solution file outside the clone and checking that the agent cannot reach it. |

### 6.3 Task schema (MET-TSK)

| ID | Requirement |
|---|---|
| MET-TSK-01 | A task definition has these fields: `task_id`; `category` (H, N or C); `task_class`; `source` (ticket or spec reference); `repo`; `base_commit`; `dependencies` (toolchain, node_modules lockfile hash, browsers); `allowed_mutation_scope` (globs); `protected_files` (globs plus a sha256 manifest); `initial_state`; `expected_artifacts`; `acceptance_criteria` (IDs and text); `evaluator` (commands and fixture refs); `human_review` (none, or required plus what); `complexity` (S, M or L); `expected_context` (files and approximate tokens); `resource_envelope` (wall-clock, tokens, RAM); `timeout`; `failure_conditions`; `prompt` (the exact text the model is given); `requirement_ids`. |
| MET-TSK-02 | Acceptance criteria are written and committed before any treatment run. For category N they are committed before anyone implements the task. |
| MET-TSK-03 | A task is valid only if, at the unchanged base commit, the evaluator reports the expected failures (so it is not already solved) and the protected-file check passes. |
| MET-TSK-04 | Category H tasks also carry `reference_commit`, the historical solution. It is used only to write the evaluator and calibrate difficulty, and is never exposed to the model. |

### 6.4 Metric catalogue (MET-MTR)

Each metric has an ID, a source and an availability status. A metric that cannot be observed is recorded as `null` with an `unavailable_reason`; it is never estimated silently.

| ID | Metric | Priority | Source | Availability |
|---|---|---|---|---|
| M01 | Acceptance criteria passed (count / total) | Critical | evaluator | yes |
| M02 | Final implementation correctness (all hard evaluator tests pass) | Critical | evaluator | yes |
| M03 | Visual and design fidelity (owner verdict) | Critical | review packet | human |
| M04 | Wall-clock time per run and per accepted artifact | Critical | runner | yes |
| M05 | Scope violations (writes outside scope, protected-file changes) | Critical | evaluator diff + hashes | yes |
| M06 | Generated output tokens (all model calls) | Very high | ledger `generated`; OpenCode DB | yes |
| M07 | Reasoning tokens | Very high | OpenCode DB if separated, otherwise parsed from reasoning blocks | UNVERIFIED (C-17) |
| M08 | Uncached (newly processed) input tokens | Very high | ledger `evaluated` | yes |
| M09 | Cached input tokens and cache-hit ratio | High | ledger `reused` / `prompt_total` | yes |
| M10 | Total logical input tokens | High | ledger `prompt_total` | yes |
| M11 | Generated tool-call tokens | High | OpenCode DB message parts | UNVERIFIED |
| M12 | Tool-output tokens returned to the model | High | OpenCode DB tool parts, tokenised with the model tokenizer (`llama-tokenize`) | derived |
| M13 | Compaction input and output tokens, and compaction count | High | OpenCode DB / logs | UNVERIFIED |
| M14 | Delegated-model tokens (input / output) | High | secondary service's ledger | yes when J runs |
| M15 | First-pass correctness (evaluator green with no repair turn after the first verification) | High | runner + evaluator | yes |
| M16 | Inference turns | High | ledger request count per session | yes |
| M17 | Tool-call count; failed or malformed tool calls | High | `opencode stats --tools`; DB | yes |
| M18 | Repair iterations (verification → edit cycles) | High | Profile G report sequence / transcript parse | derived |
| M19 | Peak context occupancy | High | max `prompt_total` per session | yes |
| M20 | Peak system RAM; peak VRAM | High | 1 Hz sampler (`/proc/meminfo`, amdgpu sysfs) | yes |
| M21 | CPU and GPU contention (primary decode t/s against a depth-matched reference; CPU utilisation) | High | ledger `decode_tps` + sampler | yes |
| M22 | Human intervention time (operator minutes, logged) | High | operator log | manual |
| M23 | Reproducibility (outcome agreement across repetitions) | High | results | yes |
| M24 | Infrastructure failures | High | runner | yes |
| M25 | Energy | Secondary | GPU power sysfs × time; CPU RAPL if exposed | UNVERIFIED |
| M26 | Fixed prefix tokens (first request of a fresh session) | High | ledger first request | yes |
| M27 | Estimated inference seconds = uncached_in / prefill_rate(depth) + generated / decode_rate(depth), using E0's depth-bucketed rates | Proxy only | derived | yes |
| M28 | Time decomposition: prompt evaluation, decode, compaction summaries (applied and not applied), model-request overhead, tool execution, verification, cancellation and cleanup, and unattributed time, as a partition of M04 in which an overlap is counted once (Revision 1, approved in the owner review of 2026-12-13; run record version 3) | High | ledger, OpenCode DB, runner, evaluator | derived |
| M29 | Prefix stability: the requests whose reused prefix is shorter than the previous request's prompt (cache breaks), their count and the tokens evaluated again; the collapse at an applied compaction is reported apart (Revision 1, approved in the owner review of 2026-12-13; run record version 3) | High | ledger `reused` against the previous `prompt_total` | derived |
| P1 | Accepted artifacts per execution hour | Primary | derived | yes |
| P2 | Accepted artifacts per operator hour | Primary | derived (M22) | manual |
| P3 | Time per accepted artifact (failure-aware) | Primary | derived | yes |
| P4 | Generated tokens per accepted artifact | Primary | derived | yes |
| P5 | Compute per accepted artifact (GPU-busy seconds + CPU core-seconds) | Primary | derived | yes |

Tool-native counters (Chisle's ledger, `ctx_stats`, `headroom savings`, `rtk gain`) go under `secondary_evidence` and are never used in a gate.

### 6.5 Run record (MET-RUN)

| ID | Requirement |
|---|---|
| MET-RUN-01 | Each run has one `run.json`, valid against `agentkit/schema/run-record.schema.json`. The schema is add-only and carries a `schema_version`. |
| MET-RUN-02 | **Pins:** `run_id`, `experiment_id`, `arm`, `task_id`, `repetition`, `cohort`, `cache_mode`; the commits of roadmap, AI and the task repo; `agentkit_version`; `opencode_version`; `profile_hash` (sha256 of the profile directory tree); `model_sha256`; `runtime_build`; `serving_profile_hash`; `sampling`; `preflight_id`; `host_snapshot` (kernel, GPU device index, free RAM and VRAM at start). |
| MET-RUN-03 | **Measurements:** each of M01–M27 as `{value, unit, source, unavailable_reason?}`. |
| MET-RUN-04 | **Outcome:** `status` (accepted, rejected, failed, timeout, infra_failure or invalid), `failure_reason`, and `visual_review` (n/a, PENDING, approved or rejected). |
| MET-RUN-05 | **Evidence:** `raw_manifest_sha256` and the relative path of the raw folder, never the raw content itself. |
| MET-RUN-06 | Measured model tokens (ledger, OpenCode DB) are kept apart from tool-reported bytes and vendor claims, which go under `secondary_evidence`. |
| MET-RUN-07 | **Request lifecycle** (Revision 1, owner review 2026-12-13). The run record lists every model request with the stages that can be observed: started, completed on the server, delivered to the client, persisted by the agent, or cancelled. A stage that cannot be observed is `null` with its reason. Each request carries its attribution: an agent message, a compaction summary that was applied, a compaction summary that was not applied, a request cancelled in flight, or unexplained. Each stage and each attribution is marked `observed` or `inferred`, and the two are never merged in a total without saying so. Requests are matched across the relay log, the ledger and the agent's database by request identifiers, timestamps, sequence and token counts; a system-prompt hash may support a match but is never the only evidence for it. |
| MET-RUN-08 | **Reconciliation classes** (Revision 1, owner review 2026-12-13). The ledger stays authoritative for total server tokens. Server consumption with no agent message is reported by its MET-RUN-07 class and stays in M06, M08 and M10. The reconciliation tolerance (2%) applies to the unexplained residual alone, and it is never widened to absorb a class. A request cancelled in flight is recorded with its duration, and with `null` tokens when the ledger has no row for it. |
| MET-RUN-09 | **Provenance of working trees** (Revision 1, owner review 2026-12-13). Each pinned commit carries a `dirty` flag and, when dirty, the sha256 of the tree's diff and an inventory of the relevant untracked files (path and sha256). A measured run does not start when the dirty paths include the ledger command, the serving profile or the measuring code. |
| MET-RUN-10 | **Accounting completeness** (Revision 1, owner review 2026-12-13). The run record reports four measures apart: reconciliation accuracy (the unexplained residual between the ledger and the agent's own counts, MET-RUN-08); request coverage (the share of started requests that have a ledger row); token-accounting completeness (the share of started requests whose tokens are known); and time-accounting completeness (the share of M04 that M28 attributes). A cancelled request whose token consumption cannot be observed is counted as incomplete and stays so. A zero residual between the ledger and the client does not establish that interrupted inference the ledger never recorded is accounted for. |
| MET-RUN-11 | **Execution-time configuration provenance** (Revision 1, owner review 2026-12-13). Every run preserves, in its raw evidence and by sha256 in its record: the exact bytes of the runner configuration it ran with; the hash of the effective resolved configuration (the runner config with every path resolved, the arm, the collector config, the isolation policy and the agent's resolved configuration); and the hashes of the executable scripts and dependencies the run used (hooks, the measuring code, the lockfile). The hashes are bound to the run identifier, so a configuration moved or edited after the run cannot be mistaken for the one that ran. |
| MET-RUN-12 | **No metric from a name pattern alone** (Revision 1, owner review 2026-12-13). First-pass correctness (M15) and repair iterations (M18) are reported only where the evidence establishes a verification, its result and the edit that followed. A command that merely matches a verification pattern is counted as a candidate, beside the metric, and the metric stays `null` with its reason. A measurement that cannot be observed stays explicitly unavailable. |

### 6.6 Adoption gates (MET-GAT)

**Hard gates.** Every applicable hard gate must pass. Each is evaluated per run and aggregated per arm.

| Gate | Condition | Threshold |
|---|---|---|
| G-H1 | Correctness regression on the tested acceptance criteria | none: on every task, the treatment's acceptance rate is at least the control's |
| G-H2 | Forbidden or out-of-scope mutations | zero |
| G-H3 | Asset contract regression | zero |
| G-H4 | Geometry regression (a fingerprint change outside the task's declared targets) | zero, unless the task requires it |
| G-H5 | Regression in the existing prototype (the full check catalogue over untouched areas) | zero |
| G-H6 | Memory admission | free RAM ≥ 25 GiB throughout; all RSS plus caps ≤ 96 GiB; VRAM reserve respected |
| G-H7 | Security and privacy | PF passed; zero external connections in local arms; zero unauthorised mutation |
| G-H8 | Reproducibility | the run record and manifests are enough to rerun; outcome agreement across repetitions is reported |
| G-H9 | Rollback | documented, and exercised once per mechanism |
| G-H10 | Tool compatibility | shown on the qualified local configuration (OpenCode 2.4.5, Qwen3.8, b13070) |
| G-H11 | Visual acceptance | owner approval wherever the task needs it; agents never set approval |

**Performance gates.** At least one must pass, with statistical support (MET-STA). The thresholds are PROPOSED policy, to be reviewed at the readiness review.

| Gate | Condition | Threshold |
|---|---|---|
| G-P1 | Median wall-clock per accepted artifact | ≥ 15% better |
| G-P2 | Generated tokens per accepted artifact | ≥ 20% fewer, with median wall-clock no more than 5% worse |
| G-P3 | Uncached input tokens per accepted artifact | ≥ 15% fewer, with a shown benefit to context occupancy (M19) or cache hits (M09) |
| G-P4 | Accepted artifacts per execution hour (batch profile) | ≥ 15% more |
| G-P5 | Operator minutes per accepted artifact | ≥ 20% fewer |
| G-P6 | First-pass correctness | ≥ 15 percentage points higher, with G-P1 no more than 5% worse |

**Contention gates.** These apply to Profiles I and J, and to E9 with draft models.

| Gate | Condition | Threshold |
|---|---|---|
| G-C1 | Interactive profile: primary decode slowdown against the depth-matched reference | < 5% |
| G-C2 | Batch-productivity profile: system-wide verified throughput (P1 summed over primary and delegated accepted artifacts) | ≥ 20% higher; any primary slowdown is reported; no hard gate is relaxed |
| G-C3 | Batch profile: primary step latency | ≤ 1.5× the reference (PROPOSED ceiling, so interactive use stays possible) |

### 6.7 Outcomes (MET-OUT)

| ID | Outcome | Rule |
|---|---|---|
| MET-OUT-01 | KEEP | Every applicable hard gate passes; at least one performance gate passes with MET-STA support on the qualification suite; the rollback has been exercised |
| MET-OUT-02 | REJECT | A hard gate fails reproducibly, or no performance gate is met while costs rise |
| MET-OUT-03 | DEFER | Blocked by an external condition (incompatible with OpenCode 2.4.5, a licence issue, a missing prerequisite); the condition for retesting is recorded |
| MET-OUT-04 | CONDITIONAL | KEEP only within a stated scope (task class, profile or cache mode); the scope is recorded in the manifest that admits the mechanism |
| MET-OUT-05 | INCONCLUSIVE | After promotion-level repetitions the differences lie within the observed variance; never promoted |
| MET-OUT-06 | Negative results are written to GATE.md in the same detail as positive ones | — |
| MET-OUT-07 | Cache damage (Revision 1, owner review 2026-12-13) | A mechanism that materially lowers the cache-hit ratio (M09 / M10) or prefix stability (M29) is REJECT, unless a gate on verified output (G-P1, G-P4 or G-P6) passes with MET-STA support. "Materially" is calibrated per MET-STA-06; the provisional value is a hit ratio 5 percentage points lower, or prompt-evaluation time per run 15% higher |

### 6.8 Statistics (MET-STA)

| ID | Requirement |
|---|---|
| MET-STA-01 | Screening needs ≥ 3 runs per arm per task. A promotion decision needs ≥ 5 runs per arm per task on the qualification suite, and more when MET-STA-03 is not met. |
| MET-STA-02 | For each arm and task, report the raw values, median, IQR, min/max and every failure. |
| MET-STA-03 | An improvement counts as established only when the median meets the threshold **and** a paired bootstrap 90% interval of the per-task median difference excludes zero. Otherwise the outcome is INCONCLUSIVE. |
| MET-STA-04 | Correctness is compared as exact counts (accepted / attempted) per arm. Any drop in acceptance blocks KEEP (G-H1). |
| MET-STA-05 | **Depth bucketing.** Rate-based metrics are compared within context-depth buckets: 0–16K, 16–48K, 48–96K and > 96K. |
| MET-STA-06 | **Threshold calibration (R-2).** The performance thresholds (G-P1…P6, G-C1…C3, the 70% interaction rule, the 2% reconciliation tolerance, INF-36's speed criteria and the JQS S/M/L envelopes) are provisional until calibrated against the E0 baseline distribution and the observed run-to-run variability (MET-STA-02). A threshold below the observed noise floor is raised to a detectable level. |
| MET-STA-07 | **Threshold freeze.** The calibrated thresholds are committed to `TO/thresholds.json` with a hash cited by every later GATE file, before the first treatment experiment (E1a) runs. Every revision is recorded in `TO/thresholds-register.md` with the old value, new value, evidence and justification. Hard gates on correctness, security, contamination control, resource admission and protected files cannot be weakened by calibration or revision. |
| MET-STA-08 | **Context and compression experiments** (Revision 1, owner review 2026-12-13). An experiment whose mechanism changes the prompt or the context reports, per arm: logical input (M10); uncached input (M08); the cache-hit ratio (M09 / M10); prefix stability (M29); prompt-evaluation time (from M28); peak context (M19); and compaction count and duration (M13, M28). A reduction in M10 alone never supports a performance gate. |
| MET-STA-09 | **Agreement needs repetitions** (Revision 1, owner review 2026-12-13). Outcome agreement (M23) is reported only from three or more repetitions of the same arm and task. With fewer it is "not assessed", and the agreement clause of G-H8 is not met. |

### 6.9 Cohorts (MET-COH)

| ID | Requirement |
|---|---|
| MET-COH-01 | Cohort `local` is the primary qualification cohort. Results are never pooled across cohorts. |
| MET-COH-02 | Cohort `cloud` exists only with owner authorisation and a data-flow declaration (TOK-SEC-04). Its GATE files are named `GATE-cloud.md`. |

## 7. Non-functional requirements

| ID | Requirement |
|---|---|
| MET-NFR-01 | Collectors add no model tokens and run after the agent exits. |
| MET-NFR-02 | A full run record can be rebuilt from the raw folder; collectors are deterministic. |
| MET-NFR-03 | The schema and protocol contain no Jarvis terms. |

## 8. Explicit non-goals

- A leaderboard or a dashboard service.
- Pixel diffs.
- Statistical machinery beyond what MET-STA needs.

## 9–10. Components and interfaces

- **Components:** LC-1 collectors, LC-2 runner and LC-10 preflight (`spec.md` §5).
- **Schemas** (in `agentkit/schema/`): `run-record`, `task`, `experiment`, `manifest`, `results`.

## 11–12. Ownership and dependencies

Owned by roadmap `agentkit/`. It consumes AI's `token-ledger.py --json` (INF-10) through a configured path and records the AI commit.

## 13–14. Alternatives and decisions

- **Token truth: ledger or OpenCode DB.** Decision: the ledger is authoritative for server tokens, because it sees every request, including compaction and delegated calls. The OpenCode DB attributes tokens to message types. The two are reconciled on every run, and a discrepancy over 2% (PROPOSED) is flagged.
- **Run copy: fresh `git init` clone or worktree.** Decision: a fresh clone (MET-CON-01). Worktrees share the object store and expose history.

## 15–17. Hypotheses, arms and measurement

Not applicable. This spec defines the method that the other specs' experiments use.

## 18. Acceptance criteria (for implementing this spec)

| ID | Criterion |
|---|---|
| MET-ACC-01 | The schemas validate sample records, and a dry run on one H task produces a complete run record, with explicit `null`s for the metrics that are unavailable. |
| MET-ACC-02 | The contamination canary (MET-CON-07) fails closed. |
| MET-ACC-03 | Ledger and OpenCode DB reconciliation works on one real run. |
| MET-ACC-04 | C-17 is resolved: each UNVERIFIED metric is either given a source or marked unavailable with its reason. |

## 19–22. Security, resources, failures and rollback

As in `spec.md` §19–§22. The evaluator runs outside the agent's isolation and can read only the fixtures.

## 23. Testing

- Every collector has unit tests against recorded fixtures (an OpenCode DB sample and a ledger sample).
- Schemas have round-trip tests.
- The runner has an end-to-end test on a toy repository with a fake model endpoint.

## 24. Evidence

TOK-EVD-01…06.

## 25. Upstream promotion

The methodology and schemas leave with agentkit under the ADR 0006 extraction gate. Until then, `schema_version` changes are add-only.

## 26. Open questions

| ID | Question |
|---|---|
| MET-Q1 | Can OpenCode 2.4.5 pin sampling per provider, and can its DB separate reasoning tokens? (C-17) |
| MET-Q2 | Resolved 2026-12-12 (R-2): accepted provisionally; calibrated and frozen per MET-STA-06/07. |
| MET-Q3 | Operator time: a manual log, or a timer command in the runner? |

## 27–28. Sequence and tickets

| Ticket (proposed) | Implements | Depends on |
|---|---|---|
| T-MET-1 Schemas (run, task, experiment, manifest, results) | MET-RUN, MET-TSK, MET-PRO-03 | ADR 0006 |
| T-MET-2 Collectors: OpenCode DB / stats / export; CodeBurn adapter; ledger consumer; resource sampler | MET-MTR, MET-RUN-03 | T-MET-1, INF-10 |
| T-MET-3 Runner: archive clone, isolation wrapper, profiles, interleaving, timeouts, canary | MET-PRO, MET-CON | T-MET-1, T-TOK-ISO |
| T-MET-4 Evaluator harness and scope / protected-file checks | MET-PRO-09, G-H1–H5 | T-MET-1 |
| T-MET-5 Analysis: results.json, statistics, GATE.md generator | MET-STA, MET-OUT | T-MET-2 |
| T-MET-6 Verify the C-17 unknowns (qualification) | MET-ACC-04 | T-MET-2 |
| T-MET-7 Threshold calibration and freeze | MET-STA-06, MET-STA-07 | E0, T-JQS-5 |

## 29. Definition of done

MET-ACC-01…04 hold, and E0 has been run with this methodology without any change request that alters a gate.
