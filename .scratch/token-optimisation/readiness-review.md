# Specification-readiness review: token-optimisation programme

Status: for owner review (2026-12-12). Scope: Phases 2–3 output. No tickets have been created and nothing has been implemented, installed or reconfigured.

## 1. What exists

| Document | Repo | Prefix | Requirements | State |
|---|---|---|---|---|
| `phase-0-source-reconciliation.md` | roadmap | C-* | 22 findings | committed (`26193e9`, `bfff200`) |
| `phase-1-repository-allocation.md` | roadmap | — | allocation, AM-1…AM-7 | committed (`bfff200`) |
| `docs/adr/0006-…-repository-allocation.md` | roadmap | — | ADR, accepted | committed (`bfff200`) |
| `spec.md` (master) | roadmap | TOK | GOV, ARC, NFR, ACC, SEC, EVD, UPS | **uncommitted draft** |
| `spec-methodology.md` | roadmap | MET | PRO, CON, TSK, MTR, RUN, GAT, OUT, STA, COH, ACC, NFR | **uncommitted draft** |
| `spec-opencode.md` | roadmap | OCO | E0–E5, E8*, CL | **uncommitted draft** |
| `spec-deterministic.md` | roadmap | DET | Profiles F, G, H; E6, E6r, E7, E7h | **uncommitted draft** |
| `spec-resources.md` | roadmap | RES | Profiles I, J; E7i, E10 | **uncommitted draft** |
| `spec-jarvis-suite.md` | roadmap | JQS | H01–H10, N01–N07, C01–C04 | **uncommitted draft** |
| `artifacts/inference-optimisation/SPEC.md` | AI | INF | E9a.0–4, E9b handoff, J serving | **uncommitted draft** |
| `traceability.md` | roadmap | — | 226 requirement IDs traced | **uncommitted draft** |

Validation run on all drafts:

- Requirement trace check: 226 IDs defined; 0 missing from the matrix; 0 cited but undefined.
- Every ticket ID cited in the matrix is defined in a spec's §28.
- Markdown table and secret-pattern check: 0 issues.

## 2. How the specs differ from the brief (Phase 0 findings, AM-1…AM-7)

1. **Baseline.** E0 is the ticket-07 qualified configuration (D-03), not the brief's theoretical defaults. Ticket 08 (RAM) and ticket 09 (256K) are not reopened.
2. **Speculative decoding has its own owner.** The AI repo owns it. The b13070 runtime already exposes `draft-mtp` and the n-gram modes, and the GGUF already contains an MTP head, so E9a.1 needs no download. The real unknown is recurrent-state rollback on 48 linear-attention layers. INF-20 probes it before any measurement.
3. **No real pending Jarvis tickets exist**, so the suite is reconstructed history (H) plus novel tasks (N) whose acceptance criteria are written first, plus cross-project tasks (C).
4. **Security preflight PF** is mandatory before E0 (AM-6). It records the resolved configuration, proves the local-only network, and isolates the filesystem from `~/AI`, `~/.config`, `~/.claude*` and sibling repos.
5. **Every repository is public.** Committed evidence is limited to manifests, hashes, compact records and GATE files. Held-out fixtures are recommended to stay local-only (JQS-Q3).
6. **Agentic OS** gets no runtime, status or schema changes. Promotion is blocked until a partner is registered (`partners.json` is empty).

## 3. Decision register (decided)

| ID | Decision | Source |
|---|---|---|
| D-01 | Generic code incubates in `roadmap/agentkit/` | Phase 1 Q&A |
| D-02 | Architecture A; B, C and D rejected; seven-spec layout | owner approval |
| D-03 | E0 = ticket-07 qualified configuration | Phase 1 Q&A |
| D-04 | Raw evidence local and gitignored; sha256 manifests committed; 90-day screening retention | Phase 1 Q&A, AM-5 |
| D-05 | Measured arms are local-only; any cloud arm is a separate cohort, CL | Phase 1 Q&A, owner |
| AM-1…AM-7 | Extraction gate; H/N/C; E9a.0–4 + E9b; J interactive/batch; archive; PF; AOS reconciliation | ADR 0006 |

## 4. Open decisions that need the owner

### 4.1 Needed before ticketing (they shape ticket scope)

| # | Decision | Where | Recommendation |
|---|---|---|---|
| R-1 | **OPS-1.** Remediate the global `"permission": "allow"` and the claude-mem cloud observer (haiku), or accept them as masked by isolated profiles? | TOK-SEC-08 | Treat OPS-1 as a separate operational task. PF must prove that the isolated profile does not inherit either setting, whatever you decide. |
| R-2 | **PROPOSED thresholds.** G-P1 15%, G-P2 20%, G-P3 15%, G-C1 5%, G-C2 +20%, G-C3 1.5×, the 70% interaction rule, 2% reconciliation, INF-36 (15% at 16–48K; prefill −5%), the S/M/L envelopes | MET-Q2, RES-Q1, INF-36, JQS §6.6 | Accept them as provisional. E0 variance may justify revising them before E1 (MET-STA). |
| R-3 | **N-task design briefs** (N01 `l1-signal-aurora`, N04 `l5-probe-relay`): names, look, measurable geometry facts | JQS-Q1 | The owner approves them before T-JQS-3 freezes them. |
| R-4 | **Fixtures branch:** keep it local-only, or push it to the public remote? | JQS-Q3 | Local-only, plus an encrypted backup. |
| R-5 | **Evidence archive path** `~/evidence-archive/token-optimisation/` and its backup | TOK-EVD-05 | Accept, or name a different disk. |
| R-6 | **C04 (TS repo):** which lesson, and is the dirty TS tree committed first? | JQS-Q4 | Defer C04. C01–C03 are enough for X1. |

### 4.2 Answerable during implementation (no owner input unless they escalate)

- MET-Q1 / C-17: whether OpenCode 2.4.5 can pin sampling per provider and separate reasoning tokens. Answered by T-MET-6.
- OCO-Q1: whether E0 includes graphify and the global commands. Answered from the ticket-07 benchmark records.
- INF-Q1: draft-mtp with the recurrent layers. Answered by INF-20.
- INF-Q3: launcher profile keys (recommended) versus direct calls.
- DET-Q1: how the pack is delivered. Measured in E6.
- DET-Q2: ts-morph versus the compiler API. Decided in T-DET-6.

### 4.3 Owner confirmations with a recommended default

| # | Question | Default |
|---|---|---|
| OCO-Q2 | E1b caps | 400 lines / 16 KiB and 200 / 8 KiB |
| OCO-Q3 | Matrix overlap groups for xerj and Repomix | as proposed, applied as matrix edits in T-OCO-2 |
| MET-Q3 | Operator time | a timer command in the runner |
| RES-Q3 | First E10 secondary model | CPU 8B (lower contention) |
| DET-Q3 | `jarvis.layout.release` agent-invoked in benchmark clones | allowed (clones only) |
| JQS-Q2 | Visual-review sampling | one packet per arm per N task, only for KEEP candidates |
| INF-Q2 | Draft-model tokenizer candidates | only if E9a.4 triggers |

## 5. Blockers and risks

| ID | Blocker or risk | Blocks | Mitigation |
|---|---|---|---|
| B-1 | **Spec commit authorisation.** The current authorisation covers only the Phase 0/1 documents and ADR 0006 | ticketing (tickets must cite committed specs) | Owner decision (see the end of this review) |
| B-2 | Partner registration missing (`partners.json` empty) | the W7 AOS promotion only | promotion-phase dependency; does not block W0–W6 |
| B-3 | Filesystem-isolation mechanism (separate user, or bubblewrap) is unchosen, and bubblewrap may need installing | PF, and so E0 | T-TOK-PF chooses. Any install is a separate approved step ("Do not install experimental tools") |
| B-4 | H10's base commit is unresolved | H10 only | T-JQS-2 resolves it, or H10 is dropped |
| K-1 | MTP on `qwen35` Vulkan may be unsupported | E9a.1 | n-gram modes, then E9a.4; DEFER until a runtime update |
| K-2 | Suite too easy or too hard for discrimination | all KEEPs | JQS-ACC-02 calibration at E0 |
| K-3 | Contamination through model memorisation of public history | H tasks | N tasks carry the weight in qualification; H vs N results reported separately |
| K-4 | Machine time: JQS-Q × arms × 5 repetitions | schedule | screening first; trim the suite if E0 exceeds one day |
| K-5 | AI repo has unrelated local changes (`ts-qwen-roadmap/PLAN.md`) and is one commit ahead | AI commits | the INF spec is staged alone when authorised |

## 6. Readiness verdict

**Ready for ticketing, with conditions:**

- B-1 is resolved (the specs are committed);
- R-1…R-5 are decided, or accepted as recommended.

Ticketing can then start with waves W0–W2:

- agentkit skeleton;
- run-record schema and collectors;
- PF;
- suite construction;
- AI tickets 11–12.

These waves need no PROPOSED threshold to be final. The thresholds only bite from E1 onward.

Not ready: anything in W3+ needs E0 calibration, which needs PF and the suite.

## 7. Next step (awaiting the owner)

1. Authorise (or decline) committing the seven spec drafts, `traceability.md` and this review:
   - six specs + matrix + review in roadmap, on `jarvis-panel-11-20`, not pushed;
   - the INF spec in the AI repo on `main`, not pushed, staged alone.
2. Decide R-1…R-6 (or accept the recommendations).
3. Authorise formal ticketing for W0–W2.
