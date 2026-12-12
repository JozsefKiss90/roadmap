# Spec: resource orchestration: Profiles I and J

Status: draft for the readiness review (2026-12-12). Owner: roadmap (workflow side). The serving side of Profile J belongs to AI (`~/AI/artifacts/inference-optimisation/SPEC.md` §J). Prefix: **RES**. Parent: `spec.md`. Method: `spec-methodology.md`.

## 1. Purpose and scope

| Profile | Purpose | Experiment |
|---|---|---|
| I | Use idle CPU for deterministic preparation and verification while the GPU serves one primary inference task | E7i |
| J | Test whether a secondary CPU or hybrid model raises system-wide verified throughput through substantial, explicitly delegated work | E10 |

## 2. Problem statement

While Qwen3.8 decodes, the 16-core CPU sits mostly idle. Ticket 08 Scenario B rejected *incidental* helper inference: title generation gave no gain, and the explore route was never called (0 subagent calls). That leaves two things untested:

- deterministic CPU work run in parallel;
- *substantial* delegated work.

The measured cost of contention is:

| Helper running beside Qwen3.8 | Qwen3.8 step slowdown |
|---|---|
| CPU-only 8B | +5.3% |
| Hybrid coder (`-ncmoe 48`) | +9.6% |

## 3. Existing implementation and measured baseline

| Fact | Value | Source |
|---|---|---|
| Primary AFK step | 21.4 s median | ram-kv GATE |
| CPU 8B (Qwen3-8B Q4_K_M) | 12.7–12.8 t/s live, RSS 12.7 GiB, pp 231–266 | ticket 08 |
| Hybrid coder, experts in RAM | 32.9–33.3 t/s decode, pp 431–437, 1.5–3.3 GiB VRAM, 17.2 GiB RSS | ticket 08 |
| Services | `llama-coder` and `llama-qwen38` have `Conflicts=`; ticket 08 ran helpers through separate test units | AI OPERATIONS |
| Admission | ≥ 25 GiB free RAM; all RSS + caps ≤ 96 GiB; 4 GiB VRAM reserve | OPERATIONS:90 |
| Scheduler | None. Agentic OS has no scheduler or service (README); ADR 0006 forbids standing services | — |

## 4. Source-of-truth references

AI OPERATIONS and the ticket 08 GATEs for the numbers. ADR 0006 and TOK-ARC-04 for the "no service" rule.

## 5. Architectural context

```text
              ┌──────────── GPU: Qwen3.8 primary session (OpenCode) ─────────────┐
batch file ─▶ agentkit batch (explicit, bounded) ─▶ CPU workers: packs (F), checks (G), indexing, evidence extraction
                                                  └▶ [J] secondary model service (AI profile) ◀─ delegation jobs
```

---

## I. Parallel CPU Job Preparation

### I.6 Functional requirements

| ID | Requirement |
|---|---|
| RES-I-01 | **Invocation.** `agentkit batch run <batch.json>` is invoked explicitly. It runs a bounded DAG of jobs and exits. There is no daemon, watcher or timer (TOK-ARC-04). |
| RES-I-02 | **Job types.** Context Pack build (F); source indexing (graphify, or the KEEP retriever); dependency analysis; test and check execution (G); evidence extraction and report generation; build preparation (`npm ci` caches, `vite build` per asset); artefact validation; preparation of independent *later* tickets' packs and clones. |
| RES-I-03 | **Dependencies.** Jobs declare their inputs and outputs. The scheduler topologically sorts them, and a job runs only when its inputs are fresh. |
| RES-I-04 | **Read/write isolation.** Each job declares read paths and write paths. Two concurrent jobs may not have overlapping write sets, nor a write set that overlaps another job's read set. Violations are refused at planning time. |
| RES-I-05 | **Worktree isolation.** A job that writes into a repository uses its own clone (MET-CON-01) or a dedicated directory, never the primary session's working tree. |
| RES-I-06 | **RAM admission.** Before starting a job, the scheduler checks that free RAM minus the job's declared peak stays ≥ 25 GiB, and that the RSS + caps rule (≤ 96 GiB) holds. A job without a declared peak is admitted only on its own. |
| RES-I-07 | **Cache interaction.** Jobs never restart or address the llama service. Preparation of later tickets never sends prompts to the primary, so the host prompt cache of the active session is untouched. |
| RES-I-08 | **Browser/GPU contention.** Browser- and GPU-using jobs are limited to 1 at a time. Perf measurement (DET-G-14) waits for exclusive access. While the primary decodes, browser jobs use software rendering only where the check allows it; otherwise they wait. |
| RES-I-09 | **Cancellation.** SIGINT cancels the whole batch. Process groups are killed and partial outputs are marked `stale`. A re-run resumes from the jobs whose outputs are complete and fresh (content hashes). |
| RES-I-10 | **Freshness.** Every output records its input hashes and is invalid if any input changed (the F freshness rule generalised). |
| RES-I-11 | **Prohibitions.** Parallel preparation is prohibited during E9a micro-benchmarks, during any GPU perf measurement, during the PF canary, while free RAM < 35 GiB (PROPOSED margin above the 25 GiB floor), and for jobs that need the primary model. |
| RES-I-12 | **CPU budget.** While the primary decodes, at most 8 threads (cores 8–15 pinned with `taskset`; llama uses 16 threads by default, so pinning that is an INF question). While the primary is idle, at most 14. Both values are PROPOSED and calibrated in E7i. |

### I.15–I.17 Experiment

| ID | Exp. | Hypothesis | Control → treatment | Metrics | Gates |
|---|---|---|---|---|---|
| RES-I-30 | E7i | Running F/G preparation for the next tasks of a sequence in parallel with the current session raises accepted artifacts per hour on a 4-task sequence without slowing the primary by ≥ 5% | SEL-5 run sequentially → SEL-5 + batch preparation, on a fixed 4-task sequence | P1, M21, M04, M20 | G-H*, G-C1, G-P4 |

---

## J. Explicit Heterogeneous Model Delegation

### J.6 Functional requirements

| ID | Requirement |
|---|---|
| RES-J-01 | **Execution modes.** These are distinguished and reported separately: **J-M1 GPU-exclusive interactive** (primary only; the control); **J-M2 CPU-assisted deterministic** (primary + Profile I, no second model); **J-M3 concurrent heterogeneous inference** (primary and secondary generate at the same time); **J-M4 phase-aware secondary scheduling** (the secondary runs only while the primary is not decoding: during tool execution, verification and operator review, using a lightweight gate read from the llama `/slots` endpoint or the runner's phase signal). |
| RES-J-02 | **Qualification profiles.** **Interactive**: G-C1 (< 5% primary slowdown) applies. **Batch productivity**: G-C2 (system-wide verified throughput ≥ +20%) and G-C3 (primary step ≤ 1.5× reference) apply instead of G-C1. Every hard gate applies to both. A configuration may qualify for one profile and not the other; the outcome is CONDITIONAL with that scope. |
| RES-J-03 | **Explicit delegation.** Work goes to the secondary only through declared jobs (job file + acceptance criteria), never through the primary model's spontaneous subagent choice. (Ticket 08 B showed that path was never taken.) |
| RES-J-04 | **Workload catalogue.** Independent test-fixture generation; code exploration reports; dependency analysis summaries; documentation drafts; implementation of bounded independent components (an S-complexity N-task component with its own acceptance tests); review assistance (a checklist pass on a diff); background evidence processing (summarising raw check logs). |
| RES-J-05 | **Held-out acceptance.** Every delegated job has acceptance criteria and deterministic checks that the secondary never sees. Independence is claimed only when a job's output passes held-out checks. Using a different prompt or a different model is not evidence of independence. |
| RES-J-06 | **Concurrency is genuine.** A run claims concurrent execution only when both services generated tokens in overlapping time windows (ledger timestamps). Sequential personas sharing one model are labelled `sequential`. |
| RES-J-07 | **Secondary candidates.** Taken from INF §J. Measured profiles: Qwen3-8B CPU-only, and the Qwen3-Coder-30B-A3B hybrid with experts in RAM. New candidates need INF admission. Ticket 08's B result is not repeated: this is a new hypothesis (substantial delegated jobs, not titles). |
| RES-J-08 | **Coordination overhead.** Recorded per job: the primary tokens spent writing and reading job files, and operator minutes. |
| RES-J-09 | **Resource admission.** Primary + secondary + caches satisfy the AI policy. The secondary is started and stopped by the runner for the run, never left resident. |

### J.15–J.17 Experiment

| ID | Exp. | Hypothesis | Control → treatment | Metrics | Gates |
|---|---|---|---|---|---|
| RES-J-30 | E10 | On a mixed batch (one L primary task + 4 delegable jobs), J-M4 and/or J-M3 raise verified accepted artifacts per hour enough to pass G-C2, and J-M4 also passes G-C1 | J-M1 (primary does everything) vs J-M2, J-M3, J-M4 | P1 (system), M21, M14, M04, M20, M22, accepted delegated artifacts, delegated-artifact quality (held-out pass rate) | G-H*, G-C1 or G-C2+G-C3 per profile |

## 7–8. Non-functional requirements and non-goals

- No standing service and no auto-scaling.
- No cloud secondary model in the local cohort.
- No repetition of the title-generation route.
- No claim of "independent review" from a second persona.

## 9–12. Components, interfaces and ownership

- `agentkit/batch/` (generic DAG, admission, locks).
- Job and batch schemas in `agentkit/schema/`.
- Secondary serving profiles and units: AI (INF §J).
- Jarvis delegable-job definitions: `TO/jarvis/delegation/`.

## 13–14. Alternatives and decisions

- **Standing scheduler vs explicit batch.** Decision: explicit batch (TOK-ARC-04). A service needs its own ADR, and Agentic OS explicitly has none.
- **Gating on the primary's phase.** The options are reading llama's `/slots` endpoint or a runner phase file. Decision deferred to T-RES-3; it must add no tokens to either model.

## 18. Acceptance criteria

| ID | Criterion |
|---|---|
| RES-ACC-01 | The batch tool refuses overlapping write sets, enforces RAM admission, cancels cleanly, and resumes from fresh outputs (fixture tests). |
| RES-ACC-02 | E7i and E10 each have GATE files. E10 reports all four modes, both qualification profiles, and genuine vs sequential concurrency. |

## 19–22. Security, resources, failures and rollback

- The secondary model runs local-only, inside the same netns rule.
- RAM exhaustion: the admission check refuses the job, and the OOM-killer is never relied on.
- Rollback: drop the batch file and stop the secondary unit.

## 23–24. Testing and evidence

Scheduler property tests (no overlapping writes, every DAG order valid). Evidence follows TOK-EVD; contention traces (1 Hz sampler + both ledgers) are raw evidence.

## 25. Upstream promotion

`agentkit/batch` follows the ADR 0006 gate. The X1 candidate is batch preparation of Agentic OS check runs.

## 26. Open questions

| ID | Question |
|---|---|
| RES-Q1 | Are the G-C2 (+20%) and G-C3 (1.5×) values acceptable for the batch profile? |
| RES-Q2 | Can llama-server's thread count and affinity be pinned without changing the production profile (an E7i-only test unit)? This is INF's decision. |
| RES-Q3 | Which secondary model is the first E10 candidate: the CPU 8B (lower contention) or the hybrid coder (faster, more VRAM)? |

## 27–28. Sequence and tickets

| Ticket (proposed) | Implements / qualifies | Depends on |
|---|---|---|
| T-RES-1 agentkit batch (generic) | RES-I-01…12 | T-DET-1 |
| T-RES-2 Qualify E7i | RES-I-30 | T-RES-1, T-DET-3, T-DET-5, SEL-5 |
| T-RES-3 Delegation jobs, phase gate, Jarvis job catalogue | RES-J-01…09 | T-RES-1, INF-50 |
| T-RES-4 Qualify E10 | RES-J-30 | T-RES-3, SEL-6 |

## 29. Definition of done

RES-ACC-01 and RES-ACC-02 hold.
