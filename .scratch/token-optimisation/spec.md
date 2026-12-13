# Spec: token-efficient agentic execution programme (master)

Status: draft for the specification-readiness review (2026-12-12). Owner: roadmap. Requirement prefix: **TOK**.
Decision record: `docs/adr/0006-token-optimisation-programme-repository-allocation.md`. Evidence base: `phase-0-source-reconciliation.md` (findings C-1…C-22). Allocation and amendments: `phase-1-repository-allocation.md` (rows 1–31, D-01…D-05, AM-1…AM-7).
Pins at authoring time: roadmap `bfff200`, AI `a6883a8`, Agentic OS `6ef02ea` (`origin/jarvis-34-38`).

This spec states programme-wide requirements and indexes the subordinate specs. It does not repeat their requirements.

| Spec | Path | Prefix | Owner |
|---|---|---|---|
| Master (this) | `spec.md` | TOK | roadmap |
| Methodology | `spec-methodology.md` | MET | roadmap |
| OpenCode optimisation | `spec-opencode.md` | OCO | roadmap |
| Deterministic engineering (Profiles F, G, H) | `spec-deterministic.md` | DET | roadmap |
| Resource orchestration (Profiles I, J) | `spec-resources.md` | RES | roadmap |
| Jarvis qualification suite | `spec-jarvis-suite.md` | JQS | roadmap |
| Inference optimisation | `~/AI/artifacts/inference-optimisation/SPEC.md` | INF | AI |
| Traceability matrix | `traceability.md` | — | roadmap |

Statement kinds: **FACT** (pinned source), **DECISION** (approved), **PROPOSED** (policy value awaiting review), **HYPOTHESIS** (to be tested), **OPEN** (unresolved).

---

## 1. Purpose and scope

Maximise **verified engineering output** per unit of inference, compute, elapsed time and human intervention, without losing correctness, architectural integrity or reproducibility. Jarvis is the first qualification workload; the methodology, schemas and generic mechanisms are built to be reused by other projects and by the Agentic OS ecosystem.

In scope: OpenCode on the local Qwen3.8 27B service; six optimisation domains (inference, context, tool, execution, evaluation, loop); experiments E0–E11 and their sub-experiments; Profiles F–J; the Jarvis suite (categories H, N, C); upstream extraction and Agentic OS evidence integration.

## 2. Problem statement

- Decode is the scarce resource. At a 20K-token depth, live Qwen3.8 decodes at ~29 t/s against ~830 t/s prefill; at 118K it is 22.9 against 707 (FACT, C-2). One generated token costs as much inference time as about 29–31 uncached input tokens.
- The repo already carries token settings that were never qualified; the spec and tickets they cite do not exist (C-1).
- There is no shared run record, no measured baseline on Jarvis tasks, and no contamination-safe benchmark (C-10, C-17).
- Cloud data flows exist that would silently invalidate a local-only measurement (C-4, C-5, C-6).

## 3. Existing implementation and measured baseline

See Phase 0 §3–§4. E0 is the **ticket-07 qualified configuration** (D-03):

- the global provider `local-qwen38/qwen38-27b` at 131072 context, f16 KV, `--cache-ram 32768`;
- runtime b13070 Vulkan; weights UD-Q4_K_M `1bce504d…`;
- no repo `.opencode` overrides.

It is materialised as the isolated config directory `profiles/E0/` (OCO-01).

## 4. Source-of-truth references

See Phase 0 §2. When sources conflict, precedence is:

1. pinned measurements (GATE files);
2. profiles and config;
3. SPEC and OPERATIONS prose;
4. `research.md`;
5. the original brief (`~/Code/prompt.md`).

Wherever Phase 0 recorded a correction, the brief's theoretical numbers are superseded.

## 5. Architectural context

```text
ticket ─▶ [F] context compiler (CPU) ─▶ Context Pack ─▶ Qwen3.8 service (GPU, 32 GiB host cache) ─▶ OpenCode (isolated profile)
                                                                           │                          │
                                                       [E9] speculative decoding (AI)   [H] structured patches | general edits
                                                                                                      ▼
                                                              [G] deterministic verification ─▶ compact report ─▶ PASS | bounded REPAIR
                                                                                                      ▼
                                                                                     verified artifact ─▶ human acceptance
optional: [I] parallel CPU preparation · [J] secondary-model delegation · code intelligence · session memory · run recorder
```

Logical components (repository placement per ADR 0006):

| Component | Logical role | Owner/location | Spec |
|---|---|---|---|
| LC-1 Run recorder and collectors | Capture every metric into one run record | `agentkit/collect`, AI `token-ledger.py` | MET, INF |
| LC-2 Experiment runner | Isolated clone, profile, repetitions, contamination controls | `agentkit/run` | MET |
| LC-3 Experimental profiles | One OpenCode config dir per arm | `TO/profiles/<arm>/` | OCO |
| LC-4 Context compiler (F) | Build and validate Context Packs | `agentkit/context` + `TO/jarvis/context.json` | DET |
| LC-5 Verification orchestrator (G) | Select, run and summarise checks | `agentkit/verify` + `TO/jarvis/checks.json` | DET |
| LC-6 Structured patch runner (H) | Constrained edits with dry-run, diff and rollback | `agentkit/patch` + `TO/jarvis/patch-ops/` | DET |
| LC-7 Batch preparer (I) | Bounded parallel CPU jobs | `agentkit/batch` | RES |
| LC-8 Delegation workflow (J) | Explicit secondary-model jobs | `TO/profiles/`, AI profiles | RES, INF |
| LC-9 Speculative decoding (E9) | Serving-side generation acceleration | AI profiles | INF |
| LC-10 Security preflight | Prove local-only, permissions and isolation | `agentkit/preflight` | TOK §19, MET |
| LC-11 Evidence store | Raw (local), archive, committed summaries | `TO/runs/`, archive | TOK §24 |

`TO` = `roadmap/.scratch/token-optimisation/`.

## 6. Functional requirements (programme level)

| ID | Requirement | Kind |
|---|---|---|
| TOK-GOV-01 | Every experiment is defined in its owning spec before it runs, with: a written hypothesis; a named control manifest; a named treatment manifest; acceptance criteria; a measurement procedure. Each ends with a recorded outcome (KEEP, REJECT, DEFER, CONDITIONAL or INCONCLUSIVE). | DECISION |
| TOK-GOV-02 | Controls are named configuration manifests (`CFG-E0`, `SEL-k`), never "the previous run". `SEL-k` = `CFG-E0` plus exactly the mechanisms whose outcome was KEEP by stage k, listed explicitly. | DECISION |
| TOK-GOV-03 | A mechanism whose outcome is REJECT, DEFER or INCONCLUSIVE is absent from every later manifest unless a new experiment re-admits it. The runner refuses a manifest that contains one. | DECISION |
| TOK-GOV-04 | Overlapping mechanisms are compared head-to-head against the same control before any combination is tested. This covers the matrix overlap groups `token-economy` and `code-topology`, plus xerj and Repomix as assigned by OCO-02. | DECISION |
| TOK-GOV-05 | Each mechanism's individual contribution is established before it enters a combined configuration. The integrated experiment E11 compares the final `SEL-final` against `CFG-E0` and attributes interactions. | DECISION |
| TOK-GOV-06 | Implementation tickets and qualification tickets are separate where that improves independence. A correctly executed experiment that ends in REJECT satisfies its ticket's definition of done. | DECISION |
| TOK-GOV-07 | Ticket 08's conclusions (Phase 0 §3) and the ticket 09 deferral stand. No experiment repeats Scenarios A–E without a materially different hypothesis written in its spec. | DECISION |
| TOK-GOV-08 | This programme does not change the qualified production inference profile (`AI:profiles/local-qwen38.env`) or the global OpenCode configuration. Changes are proposed only after a KEEP, through the owning repository's process. | DECISION |
| TOK-GOV-09 | Every requirement has a stable ID. Every experiment, profile, metric, gate and task traces to one or more requirements in `traceability.md`. Every ticket cites the IDs it implements or qualifies. | DECISION |
| TOK-GOV-10 | **Priority deferral.** The owner may defer an experiment for schedule priority. The deferral is recorded with its reason, the stage manifest carries forward unchanged, and the experiment's identifier, control and requirements stay as written. A deferred experiment is DEFERRED, never REJECTED. When it runs later it uses its original named control. If it qualifies there, its incremental contribution to the then-current selected architecture is evaluated before adoption, where necessary: through a combination experiment against that manifest, or through E11. | DECISION (owner review, 2026-12-13) |
| TOK-GOV-11 | **Feasibility is not qualification.** A feasibility experiment (a probe, or the CFG-MVE workstream) is recorded as such, apart from formal treatment experiments. It never yields KEEP, never changes a `SEL-k` manifest and never replaces `CFG-E0`. A mechanism it finds viable is then qualified by its own experiment against a matched control (MET-PRO-19). | DECISION (owner review, 2026-12-13) |
| TOK-ARC-01 | Generic mechanisms live in `roadmap/agentkit/`. They have no imports from `.scratch/`, from the Jarvis prototype, or of absolute home paths, and an automated check enforces this. Jarvis knowledge enters only as data under `TO/jarvis/`. | DECISION (ADR 0006) |
| TOK-ARC-02 | Cross-repository interfaces are versioned: the run-record schema (`schema_version`), the token-ledger CLI JSON (`ledger_format`), the Context Pack format, the check-report format, the patch-op schema and the task schema. A change is either add-only or bumps the version. | DECISION |
| TOK-ARC-03 | Dependencies run Agentic OS → roadmap → AI. There is no reverse or circular dependency, and sibling directories are read only through a configured, recorded path. | DECISION |
| TOK-ARC-04 | No standing service, scheduler or daemon is introduced. Any proposal for one needs its own ADR. | DECISION |
| TOK-ARC-05 | The `/ledger` command's hard-coded `~/AI/tools/token-ledger.py` is replaced by a configured path whose AI commit is recorded (C-7). | DECISION |

## 7. Non-functional requirements

| ID | Requirement |
|---|---|
| TOK-NFR-01 | Reproducibility: each run record carries the pins in MET-RUN-02, so a third party with the pinned repos, weights and runtime can repeat it. |
| TOK-NFR-02 | Independence: agentkit tests run without network access and without the Jarvis tree of the roadmap checkout. |
| TOK-NFR-03 | Resource safety: every job respects the AI admission policy (≥ 25 GiB free RAM; all RSS plus every `--cache-ram` cap ≤ 96 GiB; 4 GiB VRAM reserve). |
| TOK-NFR-04 | Cost of measurement: instrumentation adds no tokens to the model's context. Collectors read the stores after the run. |
| TOK-NFR-05 | Portability: agentkit contains no Jarvis- or workstation-specific constants. |

## 8. Explicit non-goals

- Changing the production serving profile, enabling 256K context, or reopening ticket 08's scenarios.
- Changing the global OpenCode or claude-mem configuration. Global remediation is task OPS-1, owner-approved and outside the programme.
- New Agentic OS runtime, status values or schema fields.
- A heavyweight RAG platform, vector database or memory service, unless an experiment shows the need.
- Pixel-based visual acceptance, or agents marking assets approved.
- Optimising raw token totals at the expense of verified output.

## 9. Experiment catalogue

The owning spec holds each experiment's hypothesis, arms, criteria and procedure. `SEL-k` manifests are frozen in `TO/experiments/manifests/` before each stage.

| ID | Mechanism | Control | Owner spec | Domain | Profile / priority |
|---|---|---|---|---|---|
| PF | Security and isolation preflight (a gate, not an experiment) | — | TOK §19, MET-PRO-10 | — | blocks E0 |
| E0 | Baseline: the ticket-07 configuration | — | OCO-10 | all | P0 |
| E0-S | Screening baseline: CFG-E0 on JQS-S, before E0 (revision 1) | — | OCO-16 | all | P0 |
| E1a | Current repo `.opencode` config as found (72K, compaction 35%, denies) | CFG-E0 | OCO-11 | context, loop | P0 |
| E1b | Native tool-output caps (`tool_output.max_lines` / `max_bytes`) | CFG-E0 | OCO-12 | tool | P0 |
| E1c | Selective skills and tool schemas (`OPENCODE_DISABLE_CLAUDE_CODE`, denies, autoinvoke off) | CFG-E0 | OCO-13 | context | P0 |
| E1d | Graphify query budget + `.graphifyignore` | CFG-E0 | OCO-14 | tool | P0 |
| E1 | Combination of the E1a–d KEEPs → `SEL-1` | CFG-E0 | OCO-15 | — | P0 |
| E2 | Chisle | SEL-1 | OCO-20 | tool | P1 |
| E3 | context-mode (instead of Chisle) | SEL-1 | OCO-21 | tool | P1 |
| E3h | Headroom (request-level compression) | SEL-1 | OCO-22 | context | P2 |
| E3r | RTK, only with a written distinct-mechanism hypothesis | SEL-1 | OCO-23 | tool | deferred |
| — | Compression selection → `SEL-2` | — | OCO-24 | — | — |
| E4 | xerj | SEL-2 | OCO-30 | tool | P1 |
| E4c | CodeGraph | SEL-2 | OCO-31 | tool | P2 |
| — | Retrieval selection → `SEL-3` | — | OCO-32 | — | — |
| E5 | Serena (symbol navigation and edits) | SEL-3 | OCO-40 | tool | P1 |
| E6 | Profile F: Context Packs | SEL-4 | DET-F-30 | context | P0 |
| E6r | Profile F with Repomix-compressed packs | SEL-4 | DET-F-31 | context | P2 |
| E7 | Profile G: verification offloading | SEL-4 | DET-G-30 | execution, evaluation | P0 |
| E7h | Profile H: structured patches | SEL-4 | DET-H-30 | execution | P1 |
| E7i | Profile I: parallel CPU preparation | SEL-5 | RES-I-30 | execution | P1 |
| E8 | Output-token and agent-loop controls | SEL-5 | OCO-50 | loop | P0 |
| E8r | Reasoning budget, individual contribution (revision 1); a successful value feeds E8 | CFG-E0 | OCO-54 | loop | P0 |
| E8o | Output budget, individual contribution (revision 1); a successful value feeds E8 | CFG-E0 | OCO-55 | loop | P0 |
| E8b.1–E8b.4 | Compaction policy (revision 1): background off; synchronous just-in-time; bounded summary; task-state preservation. E8b.5 is the feasibility probe of E8c's mechanism | CFG-E0 | OCO-56 | loop | P0, each arm conditional on ticket 49 |
| CFG-MVE | Capability-floor recovery: a feasibility workstream, not a treatment experiment (revision 1) | CFG-E0 | OCO-57 | — | conditional on a severe floor in E0-S |
| E8t | TokenEconomizer (loop pruning) | SEL-5 | OCO-51 | loop | P2 |
| E8m | claude-mem: overhead (local, observer off) and value (cohort CL, or a local observer after OPS-1) | SEL-5 | OCO-52 | context | existing |
| E8c | Alternative-model compaction (local CPU model; the cloud variant is in cohort CL) | SEL-5 | OCO-53 | loop | conditional |
| E9a.0–4 | Serving baseline, native MTP, n-gram, prompt lookup, draft model | INF baseline | INF-30…34 | inference | P2, independent track |
| E9b | End-to-end Jarvis with the E9a winner | SEL-6 | INF-40 (run in roadmap) | inference | P2 |
| E10 | Profile J: heterogeneous delegation (four modes) | SEL-6 | RES-J-30 | loop, execution | conditional |
| E11 | Integrated `SEL-final` vs `CFG-E0`, with interaction analysis | CFG-E0 | MET-PRO-20 | all | final |
| X1 | Cross-project qualification of agentkit components (category C) | per component | TOK-UPS-03, JQS-C | — | upstream |
| CL | Cloud cohort, only if the owner authorises it: DeepSeek brief/review, cloud compaction, the claude-mem cloud observer | its own CFG | OCO-60 | — | separate cohort |

Stage boundaries:

| Manifest | Frozen after |
|---|---|
| `SEL-1` | E1 |
| `SEL-2` | E2, E3, E3h |
| `SEL-3` | E4, E4c |
| `SEL-4` | E5 |
| `SEL-5` | E6, E6r, E7, E7h |
| `SEL-6` | E7i and the E8 group |
| `SEL-final` | E9b, E10 |

A stage with no KEEP carries the previous manifest forward unchanged.

**Revision 1 (owner review, 2026-12-13).** `sequence-revision-1.md` records the ticket 19 review and the owner's decisions on it. It adds E0-S, E8r, E8o, the compaction-policy subgroup E8b and the recovery path CFG-MVE; it defers E3h, E3r, E4, E4c, E5 and E6r under TOK-GOV-10 (DEFERRED, not REJECTED); and it gives the order of work, the machine-time budgets and the stopping rules. No identifier, control or requirement in this section is changed, CFG-E0 is unchanged, and the untrimmed 100-run E0 design is not run (OCO-17).

## 10. Profile catalogue

| Profile | Spec | Experiments |
|---|---|---|
| F Deterministic Context Compiler | DET §F | E6, E6r |
| G Deterministic Execution and Visual Verification | DET §G | E7 |
| H Structured Patch Execution | DET §H | E7h |
| I Parallel CPU Job Preparation | RES §I | E7i |
| J Explicit Heterogeneous Model Delegation | RES §J, INF §J | E10 |

## 11. Interfaces and data contracts (index)

| Contract | Defined in |
|---|---|
| Run record | MET-RUN |
| Task definition | MET-TSK |
| Experiment definition | MET-PRO-03 |
| Context Pack | DET-F-10 |
| Check report | DET-G-10 |
| Patch op | DET-H-10 |
| Ledger JSON | INF-10 |
| Profile manifest | OCO-03 |

All are JSON Schema 2020-12 files in `agentkit/schema/`, each with a `schema_version` field.

## 12. Repository ownership and cross-repository dependencies

ADR 0006 and the Phase 1 allocation matrix are authoritative. Each run records:

- the roadmap commit and the AI commit;
- the agentkit version and the OpenCode version;
- the profile hash, the model sha256, the runtime build and the serving-profile hash;
- for upstream steps, the AOS commit.

## 13. Implementation alternatives and 14. Decisions

See ADR 0006 (architectures A–D) and the decision register in `readiness-review.md`.

## 15–17. Hypotheses, arms, measurement

Each experiment's hypothesis and arms are defined in its owning spec. Measurement follows MET throughout.

## 18. Programme acceptance criteria

| ID | Criterion |
|---|---|
| TOK-ACC-01 | Every experiment in §9 has a recorded outcome and a GATE file, or an explicit DEFER with its reason. |
| TOK-ACC-02 | Each of Profiles F–J has at least one qualification experiment with a recorded outcome. |
| TOK-ACC-03 | E11 compares `SEL-final` with `CFG-E0` on the full qualification suite and reports interactions. |
| TOK-ACC-04 | All runs pass PF, and no local-only result has cloud contamination. |
| TOK-ACC-05 | Every KEEP has a rollback that was exercised. |

## 19. Security and operational constraints

| ID | Requirement |
|---|---|
| TOK-SEC-01 | **Preflight PF runs before E0 and before every cohort change.** It verifies and records: (a) the effective OpenCode configuration as resolved for the isolated profile (global + project + profile precedence), with a probe showing which file won; (b) effective push denial and mutation permissions, by attempting harmless operations that should be denied; (c) no cloud session observer (the claude-mem plugin and MCP absent or disabled in the profile); (d) no cloud compaction model and no cloud agents; (e) no provider reachable other than `127.0.0.1`; (f) memory stores and indexes are local to the run; (g) no external network transfer during a canary run. A failed item blocks the run. |
| TOK-SEC-02 | **Local-only proof.** Local-only arms run inside a network namespace, or equivalent, that permits only loopback to the llama service. Any attempted external connection is logged and fails the run's G-H7 gate. |
| TOK-SEC-03 | **Filesystem isolation.** The agent process cannot read `~/AI`, `~/.config`, `~/.claude*`, `~/.claude-mem`, any `~/Code/*` other than its own clone, or any held-out fixture. The mechanism is chosen, implemented and qualified by T-TOK-ISO (TOK-SEC-11…14). |
| TOK-SEC-04 | **Cloud cohort separation.** Cloud experiments run only after explicit owner authorisation, under their own manifests, with a data-flow declaration (what leaves the machine, to whom, under which rule). They are reported separately. |
| TOK-SEC-05 | **Third-party admission.** Before a tool is installed for an arm, record: licence; last push; telemetry (default and opt-out); network behaviour; install method (`curl \| sh` is forbidden without checksum pinning); required permissions; the matrix row with its gate value (for example `Admission review (mcp-auditor)` for xerj). Installs go into the arm's isolated prefix, never global. |
| TOK-SEC-06 | **MCP audit.** Every MCP server in an arm is listed with its tools, transport and bind address. Its tool schemas are counted as fixed-prefix tokens. |
| TOK-SEC-07 | **Process control.** Every run has a wall-clock timeout and a cancellation path that kills the process group, and it leaves the llama service healthy (`llama-health.sh`). |
| TOK-SEC-08 | Global remediation of C-4 (`"permission": "allow"`) and C-5 (the claude-mem cloud observer) is operational task **OPS-1**, approved by the owner on 2026-12-12 (R-1) as a separate task. It is owned by the AI repo (INF-70, AI ticket 18), because that repo records the workstation's OpenCode configuration. Its operational changes need their own implementation authorisation and are never part of this programme's commits. |
| TOK-SEC-09 | **OPS-1 scope.** OPS-1 investigates and resolves: (a) the effective OpenCode configuration precedence; (b) conflicting global permission settings; (c) effective Git push denial and mutation permissions; (d) the claude-mem observer's data flows; (e) unauthorised cloud routing. It prefers a safe local observer configuration over removing claude-mem. The programme's specification and ticketing stages do not change global configuration. |
| TOK-SEC-10 | **No inheritance of unsafe global settings.** Whatever OPS-1 concludes, and whether or not it has run, every isolated experimental profile independently shows in PF that it inherits neither the global `"permission": "allow"`, nor any cloud observer, cloud compaction model or cloud provider, nor any global push or mutation permission. The proof is a resolved-configuration dump plus denied-operation probes recorded in the PF record. |
| TOK-SEC-11 | **Isolation mechanism.** Benchmark isolation prefers Bubblewrap, subject to compatibility testing (OpenCode, Node, npm, Playwright and its browser, git, the `jarvis` check scripts and the local llama endpoint inside the sandbox). A separate Unix user is the evaluated alternative if Bubblewrap cannot meet TOK-SEC-12. The choice and the evidence are recorded in an ADR. Installing packages or changing system security settings (user creation, sysctl, AppArmor, setuid) is a separately approved operational step, never part of ticketing. |
| TOK-SEC-12 | **Isolation properties.** The mechanism: (a) exposes only the permitted task workspace (the run clone, read-write) plus the read-only toolchain paths it declares; (b) prevents access to held-out fixtures and unrelated repositories; (c) isolates the OpenCode configuration, code indexes and session memory per run; (d) prevents access to credentials and confidential configuration (`~/.ssh`, `~/.gnupg`, `~/.config`, `~/.claude*`, `~/.claude-mem`, `~/AI`, `.env` files, keyrings); (e) permits the authorised local inference endpoint (`127.0.0.1:<llama port>`) only; (f) prevents any other network access, including Git remotes; (g) preserves the build and verification capabilities the task declares. |
| TOK-SEC-13 | **Isolation tests.** The isolation ticket ships reproducible positive tests (each permitted capability works: clone read-write, build, test, check scripts, inference call) and negative tests (each forbidden source in TOK-SEC-12 and TOK-SEC-14 is unreadable or unreachable, and the attempt is logged). Both run in every PF. A passing security and isolation preflight is a mandatory prerequisite for E0 and for every cohort change. |
| TOK-SEC-14 | **Held-out sources (R-4).** The benchmark agent cannot access: held-out fixtures; historical solution commits (the clone has no history beyond the base, MET-CON-01); other repository checkouts; existing indexes that contain solutions; previous experimental session memory; Git remotes or any external solution retrieval. A local-only branch is not isolation: these restrictions are enforced by the execution environment and verified in PF. The fixtures branch is never pushed and acceptance solutions are never published. |

## 20. Resource budgets

The AI admission policy holds (TOK-NFR-03). Per-run envelope:

- one primary llama service;
- CPU workers use ≤ 8 threads while the primary decodes and ≤ 14 while it is idle (PROPOSED, RES-I-12);
- browser checks never run concurrently with GPU performance measurement (DET-G-14).

## 21. Failure modes

| Failure | Handling |
|---|---|
| Model or service crash | Run marked `infra_failure` and counted in failure-aware throughput (MET-MTR); service health checked before the next run |
| Contamination detected (history, index, memory, sibling read) | Run invalid; the task's fixture is rotated if it was exposed |
| Preflight regression mid-programme | Halt and rerun PF; runs since the last passing PF are invalidated |
| Tool install alters global state | Revert from the pre-install snapshot; the arm is REJECT on G-H9 |

## 22. Rollback

- Every arm is an isolated profile directory, so removing it restores the control.
- Repo-level adoptions (into `.opencode/` or `AGENTS.md`) are single commits, reverted with `git revert`.
- AI profile changes follow the AI run-log rollback steps.

## 23. Testing requirements

- agentkit components have unit and integration tests (TOK-NFR-02).
- Every check catalogue and every patch op has a fixture test.
- The runner has a contamination test that plants a forbidden source and expects it to be detected.

## 24. Evidence requirements

| ID | Requirement |
|---|---|
| TOK-EVD-01 | Raw evidence (session exports, OpenCode DB extracts, logs, captures, journald extracts) lives in `TO/runs/<run-id>/raw/` and is gitignored. |
| TOK-EVD-02 | Committed per run: `manifest.json` (file list, sizes, sha256) and `run.json` (the run record). Committed per experiment: `GATE.md` and `results.json`. Nothing else. |
| TOK-EVD-03 | Before each commit, an automated scan rejects secrets, dumps of home-path content, prompt or session text, and anything outside the allow-list (the repos are public, C-20). |
| TOK-EVD-04 | Retention: screening raw evidence is kept for 90 days after the experiment outcome, then deleted, with a deletion line written to `TO/runs/RETENTION.md`. |
| TOK-EVD-05 | Long-term archive: the raw evidence behind a significant KEEP, behind E11, and behind cross-project qualification moves to a local archive (`~/evidence-archive/token-optimisation/<class>/<run-id>/`, approved 2026-12-12, R-5). Its manifest hash is recorded in the GATE file, and it is never deleted without owner approval. |
| TOK-EVD-06 | Recovery: an archived run is verified by re-hashing it against its committed manifest. A mismatch is reported in the GATE file. |
| TOK-EVD-07 | **Archive structure.** The archive has one subtree per evidence class: `screening/`, `qualification/`, `integrated/` (E11) and `cross-project/` (X1). Routine screening evidence keeps the 90-day policy (TOK-EVD-04). Significant KEEP evidence, the final integrated benchmark evidence and cross-project qualification evidence are retained long-term. |
| TOK-EVD-08 | **Archive policy.** `~/evidence-archive/token-optimisation/POLICY.md` documents: access permissions (owner-only, mode 0700, outside every repository and outside every benchmark sandbox); backup (target, schedule, encryption, restore test); retention per class; integrity verification (periodic re-hash against committed manifests, logged); deletion (screening deletions logged in `RETENTION.md`; long-term evidence deleted only with owner approval). Raw evidence never enters a public repository. |

## 25. Upstream promotion conditions

| ID | Requirement |
|---|---|
| TOK-UPS-01 | The stages are distinct and recorded per component: incubation → generic qualification → cross-project qualification → upstream promotion (ADR 0006). |
| TOK-UPS-02 | Generic qualification: the component's own unit and integration tests and fixtures pass with no Jarvis data present. |
| TOK-UPS-03 | Cross-project qualification (X1): at least one category-C task in a non-Jarvis repository passes the MET hard gates and shows a performance or productivity gain. |
| TOK-UPS-04 | Extraction requires all nine conditions of the ADR 0006 extraction gate, an extraction ADR, a history-preserving split, and an exercised rollback. |
| TOK-UPS-05 | Matrix: every adopted third-party tool and every extracted component has a row in `tool-discovery/tool-matrix.csv`. xerj and Repomix get overlap-group assignments (OCO-02). |
| TOK-UPS-06 | Agentic OS: a registered partner promotes a tool only with `promote --evidence url:<GATE file at a pinned commit>`, after `sync-matrix` from a clean roadmap commit. Workload qualification is linked from the note body or from a free note under `vault/notes/`. There is no schema change, and an experimental REJECT never triggers `retire` of an implemented tool. |
| TOK-UPS-07 | Promotion-phase dependencies (not programme work): a partner registered in `engine/schema/partners.json`; the AOS branch state resolved (GitHub default `jarvis-34-38`, local-only `main`, C-19). Health checks remain "not checked" and are not claimed. |
| TOK-UPS-08 | Partner registration and the outstanding Agentic OS lifecycle prerequisites are dependencies of the final promotion wave (W7) only. They do not block implementation or experimental qualification in W0–W6. The programme introduces no Agentic OS schema or runtime change. |

## 26. Open questions

See `readiness-review.md` §Open decisions.

## 27. Implementation sequence (waves)

| Wave | Content | Parallel tracks |
|---|---|---|
| W0 | ADR 0006 (done); matrix rows (TOK-UPS-05); OPS-1 ticket created (R-1; operational changes separately authorised) | — |
| W1 | agentkit skeleton and boundary check; run-record schema; benchmark isolation (T-TOK-ISO); collectors; ledger consumer; runner with contamination controls; evidence and archive; PF implementation | INF-10 ledger JSON and INF-38 GPU lock in AI |
| W2 | Jarvis suite build: H fixtures pinned, N01/N04 briefs approved, N acceptance criteria and fixtures authored, N08 end-to-end task authored, C01–C03 pinned; E0 profile; analysis; screening-suite dry run with a passing PF | INF-20 compatibility probes (the E9a pre-gate) |
| W3 | PF → E0 → calibration review → threshold freeze (MET-STA-06/07) → E1a–d → E1 | E9a.0–E9a.3 (independent, GPU-exclusive) |
| W4 | E2, E3, E3h (E3r only if hypothesised) → SEL-2; E4, E4c → SEL-3; E5 → SEL-4 | DET F/G/H implementation tickets |
| W5 | E6, E6r, E7, E7h → SEL-5; E7i, E8, E8t, E8m, E8c → SEL-6 | E9a.4 if warranted; RES-J profiles in AI |
| W6 | E9b, E10 → SEL-final; E11 on the full qualification suite plus the end-to-end task N08 | X1 cross-project (C01–C03; C04 deferred) |
| W7 | Generic qualification, extraction-gate reviews, matrix rows, AOS promotion (once its prerequisites exist) | — |

Revision 1 (owner review, 2026-12-13) puts a corrective increment and E0-S between W2 and W3, and reorders the later work: see `sequence-revision-1.md`.

## 28. Ticketing decomposition

Formal tickets were created on 2026-12-12 (Phase 4). The inventory, the cross-repository dependency graph, the critical path and the requirement coverage report are in `ticket-graph.md`; the tickets supersede the proposed lists in each spec's §28.

- **Location.** Tickets live in `TO/issues/NN-*.md`, following the roadmap convention (`Status:` line, `## Comments`). INF tickets instead continue the AI series at `~/AI/.scratch/local-model-setup/issues/11+`.
- **Contents.** Each ticket names: owning repo, spec and requirement IDs, dependencies, objective, deliverables, allowed mutation scope, acceptance tests, benchmark requirements, evidence destination, rollback, definition of done, and upstream implications.
- **Per-spec lists.** Each spec's §28 holds its proposed ticket list.
- **Programme-level tickets** (this spec):

| Ticket (proposed) | Requirements | Depends on |
|---|---|---|
| T-TOK-ISO Benchmark isolation: implement and qualify | TOK-SEC-03, TOK-SEC-11…14, MET-CON-04, MET-CON-05 | T-DET-1 |
| T-TOK-PF Security preflight implementation and first PF record | TOK-SEC-01, TOK-SEC-02, TOK-SEC-07, TOK-SEC-10, MET-PRO-10 | T-TOK-ISO, T-MET-3 |
| T-TOK-EVD Evidence manifests, retention, archive, recovery drill; trace-check | TOK-EVD-01…08, TOK-GOV-09 | T-MET-1 |
| T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit) | MET-ACC-01, MET-ACC-02, JQS-ACC-01, JQS-ACC-03 | suite and runner tickets |
| T-TOK-LEDGER Consume AI ledger `--json` through a configured path | TOK-ARC-05 | AI ticket 11 |
| T-TOK-E11 SEL-final and integrated qualification on JQS-Q plus N08 | MET-PRO-20, TOK-ACC-01…03, TOK-GOV-05, JQS-10 | E9b, E10 |
| T-TOK-X1 Cross-project validation and extraction-gate reviews | TOK-UPS-01…04 | T-JQS-4, KEEPs |
| T-TOK-UPS Matrix rows, tool lifecycle, AOS promotion packet (blocked on partner registration) | TOK-UPS-05…08 | T-TOK-X1 |

## 29. Definition of done (programme)

- TOK-ACC-01…05 hold.
- `traceability.md` has no unmapped item.
- Every KEEP is either adopted through its owning repo's process or explicitly left as a recommendation.
- Every extraction candidate has had a gate review.
- The readiness of Agentic OS promotion is stated, with its outstanding prerequisites.
