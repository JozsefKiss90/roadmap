# Phase 1: repository ownership decision (proposal for the decision gate)

Status: **approved with amendments** (owner, 2026-12-12). Recorded as `docs/adr/0006-token-optimisation-programme-repository-allocation.md`. The amendments in §7 take precedence over earlier sections where they differ.
Inputs: `phase-0-source-reconciliation.md` (finding IDs C-n), `research.md`, `~/Code/prompt.md`.

---

## 1. Facts that constrain the decision

1. **Agentic OS is a governance register, not a runtime.** README: "no database", "every command is run by hand", "no route writes a file, runs a command or calls anything that acts". The Markdown Engine spec defers health checks, event logs and anything that acts. Promotion is blocked today (empty `partners.json`, C-12).
2. **The roadmap repo already owns** the tool matrix (authoritative input), the Jarvis workload, the `.scratch/<effort>/spec.md + issues/` convention, `research.md`, the repo OpenCode config, `scripts/q`, the brief/fixer/review agents and the `ticket-session` skill.
3. **The AI repo owns** the serving stack, the admission policies (4 GiB VRAM reserve; ≤ 96 GiB RSS + cache caps) and every server-side measurement harness (`token-ledger.py`, `contention.py`, `cache-bench.py`, `run-one.sh` + `score.py`). Its SPEC excludes cloud fallback, and roadmap AGENTS.md forbids sending `~/AI/` content to the cloud.
4. **No existing repo is a natural host for generic agent-engineering code.** TS is a learning workspace framed around Hermes (`MISSION.md`); FounderOS is a business app.
5. **A hidden dependency is live today:** roadmap `/ledger` calls `~/AI/tools/token-ledger.py` by path (C-7).

## 2. Candidate architectures

### A. Incubate at the owners, extract on a second consumer (recommended)

- Programme specs and the Jarvis suite live in roadmap `.scratch/token-optimisation/`.
- Inference-side work (E9, secondary-model serving, contention) lives in the AI repo as its own spec and continues its ticket series (11+).
- Generic mechanisms (Context Pack compiler, verification orchestrator, structured-patch runner, batch preparer, run recorder) are built in **one new top-level package directory in roadmap, `agentkit/`**: its own `package.json`, tests and fixtures, no imports from `.scratch/` or the prototype, enforced by a lint rule. Jarvis knowledge enters only through adapter data in `.scratch/token-optimisation/jarvis/`.
- **Extraction trigger:** a component moves to a dedicated repository when a second, non-Jarvis consumer qualifies it (candidates: Agentic OS repo tasks, as in AI ticket 06; TS). Extraction is recorded by an ADR in roadmap.
- Agentic OS gains no code. Qualified tools are promoted with the existing `promote --evidence url:…`; workload qualification is referenced, not copied (§5).

| For | Against |
|---|---|
| No new repo before any mechanism has proven reuse (brief §2.4, §15) | Generic code starts in a repo whose main purpose is not generic tooling |
| Reuses existing conventions, effort folder, matrix and OpenCode config | Needs a lint boundary so `agentkit/` does not absorb Jarvis assumptions |
| One clone for most experiments; cross-repo pinning only for AI | Later extraction is a migration (history-preserving `git subtree split`) |
| Acyclic: roadmap → AI (CLI contract); Agentic OS → roadmap (existing sync) | |

### B. Dedicated qualification repository now

New repo holding methodology, schemas, harness and generic kit; roadmap keeps the Jarvis suite and adapters; AI keeps inference.

| For | Against |
|---|---|
| Cleanest separation and independent testability from day one | Creates a repo before any capability exists (brief §2.4) |
| Natural home once several projects consume it | Every experiment pins three repos from E0: more friction for one owner |
| | No conventions yet; risk of speculative framework design (brief §15) |

### C. Agentic OS hosts methodology, harness and kit

| For | Against |
|---|---|
| One "OS" for discovery, qualification and lifecycle | Contradicts the README and the deferred-scope list; needs an ADR revising the core boundary |
| | Mixes an attested register with an executor whose output it would then attest |
| | `main` is 39 commits behind the integration branch; no remote; no partners |

Rejected for now. A later, separate ADR could add a **read-only** qualification view to Jarvis, consistent with its route style.

### D. AI repo hosts the whole programme

| For | Against |
|---|---|
| Strongest harness and GATE conventions | Workstation-scoped; OpenCode, Jarvis and matrix work do not belong there |
| | AI-repo content may not go to the cloud, which would taint generic code meant for cloud review |

Rejected except for the inference domain, which A already places there.

## 3. Repository allocation matrix (architecture A)

Abbreviations: **R** = roadmap, **AI** = AI repo, **AOS** = Agentic OS, **TO** = `R:.scratch/token-optimisation/`, **AK** = `R:agentkit/`.

| # | Capability or artifact | Owner | Directory | Reason | Canonical source | Consumers | Dependency direction | Interface | Versioning | Evidence location | Promotion mechanism | Migration path | ADR |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Master programme spec (incl. upstream-integration chapter) | R | `TO/spec.md` | Effort-folder convention; R owns matrix and Jarvis | itself | AI spec, all tickets | AI spec references R by commit | Requirement IDs `TOK-*` | Commit + revision line | — | — | — | R ADR 0006 records this allocation |
| 2 | Methodology spec | R | `TO/spec-methodology.md` | Generic, first used here | itself | AK, AI spec | AI reads by commit | `MET-*` IDs; schemas in AK | Commit | — | Moves with AK on extraction | `git subtree split` | Covered by 0006 |
| 3 | Run-record JSON Schema | R | `AK/schema/run-record.schema.json` | One canonical schema | itself | AK collectors, AI E9a records | AI validates against a pinned copy | JSON Schema 2020-12 | `schema_version`, add-only (AOS convention) | — | — | Vendored into AI by hash, never by path | No |
| 4 | Server-side token/timing collector | AI | `AI:tools/token-ledger.py` (+ `--json` mode) | Reads AI services' journald | itself | AK run recorder, `/ledger` | R → AI via CLI contract | Versioned JSON output; AI commit recorded per run | AI commit | `AI:benchmarks/` for AI-run experiments | — | Replace the `~/AI/...` path in `/ledger` with a configured, recorded path (fixes C-7) | No |
| 5 | Client-side collectors (`opencode stats`, session export, CodeBurn) | R | `AK/collect/` | Generic OpenCode instrumentation | itself | all experiments | AK → OpenCode, CodeBurn (pinned) | CLI → run record | Pinned tool versions in run record | `TO/runs/` | Matrix rows (codeburn exists; opencode stats added) | — | No |
| 6 | Experiment runner (isolated clone, pinned config, N repetitions) | R | `AK/run/` | Generic; seeded from AI `run-one.sh`/`score.py` (copied with provenance, not imported) | itself | all experiments | AK → git, OpenCode | CLI + experiment definition | Package version | `TO/runs/` | — | Extract with AK | No |
| 7 | Experiment definitions E0–E11 + sub-experiments | R (E9a: AI) | `TO/experiments/`; `AI:artifacts/inference-optimisation/experiments/` | Owned by the spec stating the hypothesis | itself | runner | — | Schema-validated files | Git | per experiment | — | — | No |
| 8 | Profile F Context Pack compiler (generic) | R | `AK/context/` | Extends `brief` agent and `brief-template.md` | itself | Jarvis adapter, later other repos | AK → graphify CLI (external) | CLI: ticket + adapter → pack + manifest | Package + pack-format version | `TO/runs/` | In-house matrix row after qualification | Extract with AK | No |
| 9 | Profile F Jarvis adapter (paths, protected files, test commands, budgets) | R | `TO/jarvis/context.json` | Application data | itself | AK context | data only | JSON (AK schema) | Git | — | — | Stays in R | No |
| 10 | Profile G verification orchestrator (generic) | R | `AK/verify/`, seeded from `scripts/q` | `scripts/q` stays the thin wrapper it calls | itself | Jarvis adapter | AK → existing check scripts by command | CLI: catalogue → compact JSON + raw evidence dir | Report-format version | `.scratch/.logs/` raw; `TO/runs/` summary | In-house matrix row | Extract with AK | No |
| 11 | Profile G Jarvis check catalogue (commands, order, concurrency, human-review flags) | R | `TO/jarvis/checks.json` | Prototype scripts unchanged | itself | AK verify | data only | JSON | Git | — | — | Stays in R | No |
| 12 | Profile H structured patch runner (JSON/AST ops, dry-run, diff, rollback) | R | `AK/patch/` | Generic | itself | Jarvis adapter | AK → ts-morph / tree-sitter (pinned) | CLI: op file → diff + evidence | Op-schema version | `TO/runs/` | Matrix rows for ts-morph, tree-sitter first | Extract with AK | No |
| 13 | Profile H Jarvis operations (material property, palette key in both themes + `PALETTE_GROUPS`, asset version, registry entry, composition entry, layout release) | R | `TO/jarvis/patch-ops/` | Encodes AGENTS.md rules | itself | AK patch | data + small adapters | Op definitions | Git | — | — | Stays in R | No |
| 14 | Profile I batch preparer (bounded, explicitly invoked, worktree-isolated) | R | `AK/batch/` | Generic; no service | itself | experiments | AK reads AI policy values (pinned) | CLI | Package version | `TO/runs/` | — | A standing service needs its own ADR | Only if a service is proposed |
| 15 | Resource admission and contention measurement | AI | `AI:tools/`, `OPERATIONS.md` | Existing policy owner | itself | AK batch, Profile J | R reads AI by commit | Documented numbers + `contention.py` | AI commit | `AI:benchmarks/` | — | — | No |
| 16 | Profile J secondary-model serving profiles | AI | `AI:profiles/`, launcher | Only AI defines served models | itself | Profile J workflow | — | systemd unit + profile | AI commit | `AI:benchmarks/` | — | — | No (AI SPEC update) |
| 17 | Profile J delegation workflow and quality qualification | R | `TO/experiments/E10*`; agent defs in `TO/profiles/` | Agent-side workflow | itself | — | R → AI profile (pinned) | Provider entry in an isolated config | Git | `TO/runs/` | Winning agents copied into `R:.opencode/` by ticket | — | No |
| 18 | Speculative decoding micro-benchmarks (E9a: acceptance, depth-bucketed t/s, memory, contention) | AI | `AI:artifacts/inference-optimisation/SPEC.md`; `AI:.scratch/local-model-setup/issues/11+` | Server flags and profiles | itself | E9b | — | GATE.md | AI commit | `AI:benchmarks/YYYY-MM-DD-spec-decode/` | Profile change via AI process | — | No |
| 19 | E9b end-to-end task latency with the chosen speculative profile | R | `TO/experiments/E9b` | Needs the Jarvis suite | itself | — | R → AI profile (pinned) | run record | Git | `TO/runs/` | — | — | No |
| 20 | Isolated experimental OpenCode profiles (one config dir per arm) | R | `TO/profiles/<arm>/` | Never change global config to qualify Jarvis (brief §16) | itself | runner | — | Config dir per run; hash recorded | Config hash | run record | KEEP settings promoted into `R:.opencode/` by ticket | — | No |
| 21 | Production repo OpenCode config | R | `R:.opencode/`, `R:AGENTS.md` | Existing | itself | Jarvis sessions | — | — | Git | — | Changed only by KEEP results | Fix dangling comments (C-1) | No |
| 22 | Jarvis benchmark suite (tasks, base commits, mutation scope, protected-file manifests) | R | `TO/jarvis/tasks/` | Application-specific | itself | runner | — | Task schema (MET) | Git | — | — | Stays in R | No |
| 23 | Held-out acceptance fixtures | R | branch `token-optimisation/fixtures`, never present in run clones | Contamination control | itself | evaluator only | — | Fixture manifest with hashes | Git | — | — | — | No |
| 24 | Run clones | — | Fresh clones truncated at the base commit, outside the repo | Solutions exist in later commits | — | — | — | — | — | — | — | — | No |
| 25 | Raw evidence (session exports, logs, captures) | R (local only) | `TO/runs/<run-id>/raw/` gitignored; sha256 manifest committed | Size and confidentiality | manifest | evaluator | — | Manifest | Hash | local disk | — | — | Owner decision D-04 |
| 26 | Compact results and GATE per experiment | R (E9a: AI) | `TO/experiments/<id>/GATE.md` | Reuses the AI GATE convention | itself | AOS evidence links | AOS links → R/AI | `url:` evidence | Commit | itself | — | — | No |
| 27 | New matrix rows (RTK, tree-sitter, ts-morph, opencode stats, MTP/speculative decoding, in-house AK components) and xerj/Repomix overlap groups | R | `R:tool-discovery/` | Authoritative matrix input | itself | AOS via `sync-matrix` | AOS → R (existing) | CSV + JSON | Git; AOS snapshot pins the commit | `tool-discovery/evidence/` | — | — | No |
| 28 | Tool lifecycle status (catalogued / implemented / retired) | AOS | `vault/tools/*.md`, `vault/log.md` | Existing owner | itself | Jarvis, roadmap `tool-state.json` | — | `promote` / `retire` | Append-only log | `evidence: url:` → GATE in R/AI | `promote` with attestation | Blocked until a partner is registered (C-12) | No (no schema change) |
| 29 | Workload qualification records | R / AI | GATE files, **referenced** from AOS note bodies or `vault/notes/` free notes | Keeps workload results separate from ecosystem status (brief §14) | GATE | AOS readers | AOS → R/AI by URL + commit | Link only | — | GATE | — | A structured field only after an AOS ADR, once ≥ 3 qualifications exist | Deferred AOS ADR |
| 30 | Generic component extraction | R → new repo | — | Second consumer has qualified it | AK at the extraction commit | other repos | new repo depends on nothing in R | npm package / CLI | semver | cross-project GATE | Matrix row + AOS promote | `git subtree split` | R ADR at extraction |
| 31 | Cross-project validation tasks | R | `TO/cross-project/` | Programme governance | itself | — | R → target repo by pinned clone | Task schema | Git | `TO/runs/` | — | — | No |

Every cross-repo run records: R commit, AI commit, AK version, OpenCode version, config-dir hash, model sha256, runtime build, profile hash and, for upstream steps, the AOS commit.

**Dependency graph (acyclic):**

```text
AOS ──sync-matrix, evidence links──▶ R ──CLI contract, pinned profile values──▶ AI
                                     │
                                     └── agentkit/ (no inbound dependency from Jarvis; extracted later)
AI depends on nothing in R or AOS (E9a is self-contained; E9b lives in R).
```

## 4. Proposed specification set (brief §17: nine consolidated to seven)

| Spec | Owner and path | Covers |
|---|---|---|
| Master programme | `R:TO/spec.md` | Objectives, architecture, allocation, governance, **upstream promotion and AOS integration** (merged in) |
| Methodology | `R:TO/spec-methodology.md` | Protocol, task schema, metrics, run record, gates, outcomes |
| OpenCode optimisation | `R:TO/spec-opencode.md` | E1–E5, E8 and sub-experiments (compression, retrieval, symbol tools, output/loop controls, claude-mem, compaction model, RTK, TokenEconomizer, Headroom) |
| Deterministic engineering | `R:TO/spec-deterministic.md` | Profiles F, G, H; Repomix and CodeGraph as Profile F inputs |
| Resource orchestration | `R:TO/spec-resources.md` | Profiles I and J (workflow side) |
| Jarvis qualification | `R:TO/spec-jarvis-suite.md` | Task suite, new asset generation and integration, fixtures, human review |
| Inference optimisation | `AI:artifacts/inference-optimisation/SPEC.md` | E9a speculative decoding (MTP, n-gram, draft), cache behaviour, secondary serving profiles for J |

## 5. Decisions resolved from evidence

| ID | Decision | Evidence |
|---|---|---|
| R-01 | Agentic OS gets **no runtime, no new status values and no schema change** in this programme. Workload qualification is referenced through `evidence url:` and note bodies or free notes. | AOS README; strict `tool-note.ts`; brief §14 |
| R-02 | New tools enter only through `roadmap/tool-discovery/tool-matrix.csv`, then `sync-matrix`. | AOS sync rules; matrix README |
| R-03 | Inference experiments live in the AI repo and continue its ticket numbering (11+). E9 must not overlap ticket 10 (Magnitude). | AI conventions; ticket 10 scope |
| R-04 | ADRs go in the repo that owns the decision (roadmap 0006 for this allocation). | C-18 |
| R-05 | TS and FounderOS are not hosts. TS is a candidate second consumer for cross-project validation. | TS `MISSION.md`; FounderOS README |
| R-06 | Experiments use isolated OpenCode config directories and never edit `~/.config/opencode`. | brief §16, §22 |
| R-07 | Run clones carry no history past the base commit. | Contamination control (brief §11.3); solutions exist in later commits (C-10) |
| R-08 | Ticket 08 conclusions stand. Profile J tests a new hypothesis (substantial delegated work), with ticket 08's contention numbers (+5.3% / +9.6%) as prior evidence. | ticket 08 |

## 6. Owner decisions (Grill Me, answered 2026-12-12)

| ID | Question | Decision |
|---|---|---|
| D-01 | Where do generic mechanisms incubate? | **Decided: A, `roadmap/agentkit/`**, lint-isolated; extracted to its own repo (ADR) when a second, non-Jarvis consumer qualifies a component |
| D-03 | Which configuration is E0 (C-3)? | **Decided: the ticket-07 qualified configuration is E0.** The current repo `.opencode` config is treatment E1a |
| D-04 | Raw evidence: where and how long? | **Decided: gitignored under `TO/runs/<id>/raw/`**, sha256 manifest and compact GATE committed, kept 90 days |
| D-05 | Cloud routing in experiments | **Decided: measured arms are local-only** (claude-mem observer off in the isolated profile, no DeepSeek agents). claude-mem and cloud compaction are tested as their own arms with declared data flows |

The allocation as a whole (architecture A, the matrix in §3, rejection of B, C and D for this programme, the seven-spec layout in §4) was approved on 2026-12-12 with the amendments in §7.

## 7. Owner amendments (2026-12-12)

| ID | Amendment | Effect on this document |
|---|---|---|
| AM-1 | **Extraction gate strengthened.** A second, non-Jarvis consumer is necessary but not sufficient. Extraction additionally needs: independent unit and integration tests; no Jarvis imports or dependencies; no hard-coded workstation or sibling-repo paths; documented, versioned public interfaces; portable configuration; enforced dependency boundaries; demonstrated independent installation and execution; documented extraction, migration and rollback procedures. Incubation, generic qualification, cross-project qualification and upstream promotion stay distinct stages. | Row 30 and §2-A: the trigger is the full gate (ADR 0006 §Extraction gate), not consumer count alone. |
| AM-2 | **Benchmark categories H, N, C.** H = historical tasks from pinned pre-implementation commits; N = novel tasks with no reference implementation (must include new standalone three.js asset generation, new asset registration, integration of a new asset into the composition, novel geometry/material/animation, and extension of an integration or verification mechanism); C = cross-project tasks. Acceptance criteria are written before any implementation. Held-out fixtures and solutions are protected from Git history, remotes, code indexes, session memory, sibling directories and any other reachable source. | Rows 22–24, 31: run clones also exclude remotes, graphify indexes built after the base commit, claude-mem and sibling checkouts. |
| AM-3 | **E9 restructured around native MTP:** E9a.0 current serving config; E9a.1 native MTP; E9a.2 n-gram; E9a.3 prompt-lookup; E9a.4 separate draft model (conditional on earlier results); E9b end-to-end Jarvis. Compatibility with b13070, Vulkan and `qwen35` is verified first. After spec and ticket approval E9a may run independently of the Jarvis sequence, subject to resource isolation. The production inference profile is not changed before qualification. | Row 18–19. |
| AM-4 | **Profile J gates split.** The 5% primary-slowdown target holds for interactive execution. A separate batch-productivity profile may accept more slowdown if total verified throughput improves materially. Four execution modes are distinguished: GPU-exclusive interactive; CPU-assisted deterministic; concurrent heterogeneous inference; phase-aware secondary-model scheduling. Correctness, memory-admission and security hard gates are unchanged. Evaluation is system-wide verified throughput. | Rows 15–17. |
| AM-5 | **Evidence retention refined.** 90 days for ordinary screening evidence. Raw evidence behind significant KEEP decisions, the final integrated benchmark and cross-project qualification goes to a long-term local archive. Only approved, non-sensitive manifests, hashes, compact run records and GATE files are committed. Retention, archival, recovery and deletion are documented. | Row 25; D-04. |
| AM-6 | **Mandatory security preflight before E0.** Verify: effective OpenCode configuration precedence; effective push denial and mutation permissions; cloud session observers off; cloud compaction and auxiliary agents off; no unauthorised cloud fallback; isolated session memory and experiment indexes; no unauthorised external transfer. Local-only arms must be demonstrably local-only. Cloud experiments, if authorised later, are a separate cohort with declared data flows, never pooled with local-only results. No global OpenCode change during spec preparation; global remediation is a separate owner-approved operational task. | C-4, C-5 move from "owner actions" into a programme gate. |
| AM-7 | **Agentic OS reconciled** against `github.com/JozsefKiss90/agentic-os` before upstream requirements are final (Phase 0 C-19). No runtime, status values or schema changes. Partner registration and other lifecycle prerequisites are explicit dependencies of the promotion phase. | Rows 28–29; R-01. |


