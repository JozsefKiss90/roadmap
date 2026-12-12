# Specification-readiness review: token-optimisation programme

Status: approved by the owner (Phase 3, 2026-12-12). Decisions R-1…R-6 are recorded in §3 and the specs are amended to match. Phase 4 ticketing has started (`ticket-graph.md`). Nothing has been implemented, installed or reconfigured.

## 1. What exists

| Document | Repo | Prefix | Requirements | State |
|---|---|---|---|---|
| `phase-0-source-reconciliation.md` | roadmap | C-* | 22 findings | committed (`26193e9`, `bfff200`) |
| `phase-1-repository-allocation.md` | roadmap | — | allocation, AM-1…AM-7 | committed (`bfff200`) |
| `docs/adr/0006-…-repository-allocation.md` | roadmap | — | ADR, accepted | committed (`bfff200`) |
| `spec.md` (master) | roadmap | TOK | GOV, ARC, NFR, ACC, SEC, EVD, UPS | committed (`94301a8`), amended for R-1, R-4, R-5 and promotion |
| `spec-methodology.md` | roadmap | MET | PRO, CON, TSK, MTR, RUN, GAT, OUT, STA, COH, ACC, NFR | committed (`94301a8`), amended for R-2 and R-4 |
| `spec-opencode.md` | roadmap | OCO | E0–E5, E8*, CL | committed (`94301a8`) |
| `spec-deterministic.md` | roadmap | DET | Profiles F, G, H; E6, E6r, E7, E7h | committed (`94301a8`) |
| `spec-resources.md` | roadmap | RES | Profiles I, J; E7i, E10 | committed (`94301a8`) |
| `spec-jarvis-suite.md` | roadmap | JQS | H01–H10, N01–N08, C01–C04 | committed (`94301a8`), amended for R-3, R-4 and R-6 |
| `artifacts/inference-optimisation/SPEC.md` | AI | INF | E9a.0–4, E9b handoff, J serving, GPU lock, OPS-1 | committed (`7bde6e5`), amended (INF-38, INF-70) |
| `traceability.md` | roadmap | — | every requirement ID traced | committed (`94301a8`), amended |

Validation after the amendments: see `ticket-graph.md` §8. It covers requirement tracing, ticket references, dependency cycles and gate placement.

## 2. How the specs differ from the brief (Phase 0 findings, AM-1…AM-7)

1. **Baseline.** E0 is the ticket-07 qualified configuration (D-03), not the brief's theoretical defaults. Ticket 08 (RAM) and ticket 09 (256K) are not reopened.
2. **Speculative decoding has its own owner.** The AI repo owns it. The b13070 runtime already exposes `draft-mtp` and the n-gram modes, and the GGUF already contains an MTP head, so E9a.1 needs no download. The real unknown is recurrent-state rollback on 48 linear-attention layers. INF-20 probes it before any measurement.
3. **No real pending Jarvis tickets exist**, so the suite is reconstructed history (H) plus novel tasks (N) whose acceptance criteria are written first, plus cross-project tasks (C). N08 adds an end-to-end novel task for E11 (R-3).
4. **Security and isolation preflight PF** is mandatory before E0 (AM-6). Isolation is enforced by the execution environment (TOK-SEC-11…14), not by branch locality.
5. **Every repository is public.** Committed evidence is limited to manifests, hashes, compact records and GATE files. Held-out fixtures stay local-only and are never pushed (R-4).
6. **Agentic OS** gets no runtime, status or schema changes. Promotion is a W7 dependency only (TOK-UPS-08).

## 3. Decision register (decided)

| ID | Decision | Source | Recorded in |
|---|---|---|---|
| D-01 | Generic code incubates in `roadmap/agentkit/` | Phase 1 Q&A | ADR 0006 |
| D-02 | Architecture A; B, C and D rejected; seven-spec layout | owner approval | ADR 0006 |
| D-03 | E0 = ticket-07 qualified configuration | Phase 1 Q&A | OCO-01 |
| D-04 | Raw evidence local and gitignored; sha256 manifests committed; 90-day screening retention | Phase 1 Q&A, AM-5 | TOK-EVD-01…04 |
| D-05 | Measured arms are local-only; any cloud arm is a separate cohort, CL | Phase 1 Q&A, owner | TOK-SEC-04, MET-COH |
| AM-1…AM-7 | Extraction gate; H/N/C; E9a.0–4 + E9b; J interactive/batch; archive; PF; AOS reconciliation | owner | ADR 0006 |
| D-06 (R-1) | OPS-1 approved as a separate operational task, owned by the AI repo (ticket 18). It covers config precedence, conflicting permissions, push and mutation permissions, claude-mem data flows and cloud routing, and prefers a safe local observer over removal. Changes need separate implementation authorisation. Isolated profiles prove non-inheritance of unsafe global settings on their own | owner, 2026-12-12 | TOK-SEC-08…10, INF-70 |
| D-07 (R-2) | Performance thresholds accepted provisionally. They are calibrated against the E0 distribution and variability, and frozen before the first treatment experiment. Hard gates are never weakened. Every revision is recorded and justified | owner, 2026-12-12 | MET-STA-06, MET-STA-07 |
| D-08 (R-3) | N01 `l1-signal-aurora` and N04 `l5-probe-relay` approved as concepts. Full briefs (geometry, material, animation, acceptance) are owner-approved before fixtures freeze. N01–N03 keep frozen intermediate fixtures. E11 adds N08, an end-to-end task with no frozen intermediates | owner, 2026-12-12 | JQS-09, JQS-10 |
| D-09 (R-4) | Held-out fixtures are local-only and never pushed; acceptance solutions are never published. Branch locality is not isolation: the benchmark environment denies fixtures, solution history, other checkouts, solution-bearing indexes, prior session memory, remotes and external retrieval, and PF verifies it | owner, 2026-12-12 | TOK-SEC-14, MET-CON-05 |
| D-10 (R-5) | Archive at `~/evidence-archive/token-optimisation/`, with `screening/`, `qualification/`, `integrated/` and `cross-project/` subtrees. 90-day retention for routine screening evidence; long-term retention for significant KEEP, final integrated and cross-project evidence. `POLICY.md` documents access, backup, retention, integrity and deletion | owner, 2026-12-12 | TOK-EVD-05, TOK-EVD-07, TOK-EVD-08 |
| D-11 (R-6) | C04 (TS) deferred. C01 and C02 (Agentic OS) are the initial non-Jarvis candidates. TS and other consumers are reconsidered after the first reusable agentkit components qualify | owner, 2026-12-12 | JQS-11 |
| D-12 | A dedicated W1 ticket implements and qualifies benchmark isolation. Bubblewrap is preferred, subject to compatibility testing; a separate Unix user is the alternative. The chosen mechanism is recorded in an ADR by that ticket. No installs or system security changes happen during ticketing | owner, 2026-12-12 | TOK-SEC-11…13, T-TOK-ISO |
| D-13 | Partner registration and the outstanding AOS lifecycle prerequisites are W7 dependencies only. No AOS schema or runtime change | owner, 2026-12-12 | TOK-UPS-07, TOK-UPS-08 |
| D-14 | GPU exclusivity is a lock convention defined in the AI repo (`tools/gpu-lock.sh`). The roadmap runner consumes it, keeping the dependency direction roadmap → AI | Phase 4 design (follows from the owner's "explicit GPU resource exclusivity") | INF-38 |
| D-15 | N08 reuses the N01 brief, so that stage-wise (N01–N03) and end-to-end (N08) results describe the same asset. Its acceptance is the union of the N01, N02 and N03 criteria | Phase 4 design (default; the owner may substitute a separate brief) | JQS-10 |

D-14 and D-15 are design defaults made while ticketing. Neither changes a decision the owner has taken, and either can be reversed before its ticket starts.

The decisions need no separate ADR now. Each is a scope or policy decision recorded in its requirement. The one open architectural choice, the isolation mechanism, gets its ADR from T-TOK-ISO once compatibility evidence exists.

## 4. Open decisions

### 4.1 Before ticketing

None. R-1…R-6 are resolved (§3).

### 4.2 Answerable during implementation (no owner input unless they escalate)

- MET-Q1 / C-17: whether OpenCode 2.4.5 can pin sampling per provider and separate reasoning tokens. Answered by T-MET-6.
- OCO-Q1: whether E0 includes graphify and the global commands. Answered from the ticket-07 benchmark records in T-OCO-1.
- INF-Q1: draft-mtp with the recurrent layers. Answered by AI ticket 12.
- INF-Q3: launcher profile keys (recommended) versus direct calls. Decided in AI ticket 12.
- DET-Q1: how the pack is delivered. Measured in E6.
- DET-Q2: ts-morph versus the compiler API. Decided in T-DET-6.
- Isolation mechanism: Bubblewrap or a separate Unix user. Decided by T-TOK-ISO's compatibility tests, with an ADR.

### 4.3 Owner confirmations with a recommended default

These defaults are applied in the tickets unless the owner changes them.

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
| B-1 | ~~Spec commit authorisation~~ | — | Resolved: specs committed (`94301a8`, `7bde6e5`) |
| B-2 | Partner registration missing (`partners.json` empty) | T-TOK-UPS (W7) only | W7 dependency (TOK-UPS-08); does not block W0–W6 |
| B-3 | Bubblewrap may be absent or incompatible, and a separate Unix user needs a system change | T-TOK-ISO, and so PF and E0 | The compatibility test is read-only. Any install or user creation is a separately approved operational step |
| B-4 | H10's base commit is unresolved | H10 only | T-JQS-2 resolves it, or H10 is dropped with its reason |
| B-5 | Implementation is not yet authorised | every ticket | Owner authorisation after this phase |
| B-6 | Owner approval of the N01 and N04 briefs | T-JQS-3 fixture freeze, and so T-TOK-DRY and E0 | T-JQS-3 delivers the briefs first, for approval |
| K-1 | MTP on `qwen35` Vulkan may be unsupported | E9a.1 | n-gram modes, then E9a.4; DEFER until a runtime update |
| K-2 | Suite too easy or too hard for discrimination | all KEEPs | JQS-ACC-02 calibration at E0 |
| K-3 | Contamination through model memorisation of public history | H tasks | N tasks carry the weight in qualification; H and N results reported separately |
| K-4 | Machine time: JQS-Q plus N08 × arms × 5 repetitions | schedule | screening first; trim the suite if E0 exceeds one day |
| K-5 | AI repo has unrelated local changes (`ts-qwen-roadmap/PLAN.md`, `.scratch/token-optimisation/`) | AI commits | AI documents are staged by explicit path only |
| K-6 | Calibration finds a threshold below the noise floor | W3+ decisions | MET-STA-06 raises it to a detectable level, recorded in the register |

## 6. Readiness verdict

**Ready for implementation authorisation** for waves W0–W2. Those tickets are complete (`ticket-graph.md` §5). W3 tickets are drafts with explicit E0 and preflight dependencies. W4–W7 tickets are provisional and are refined after earlier results.

## 7. Next step (awaiting the owner)

Authorise (or decline) implementation of W0–W2 in the recommended order (`ticket-graph.md` §10).
