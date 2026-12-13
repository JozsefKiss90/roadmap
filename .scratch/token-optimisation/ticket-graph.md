# Token-optimisation programme: tickets and dependency graph

Status: Phase 4 ticketing, 2026-12-12. Implementation is **not authorised**. This file is the programme's single cross-repository dependency graph and its requirement → ticket coverage report. **Revision 1 (2026-12-13)** adds tickets 49–58 after the ticket 19 review and the owner's review of it; its changes are edited in by hand and summarised in §12. The owner authorised the CPU-only corrective increment (tickets 49–53 and 56) on 2026-12-13; nothing else is authorised.

- Roadmap tickets: `issues/NN-*.md` (this directory), following `docs/agents/issue-tracker.md` (`Status:` and `Blocked by:` lines).
- AI tickets: `~/AI/.scratch/local-model-setup/issues/11…19-*.md`, continuing that repo's series (`**Blocked by:**`, `**Status:**`).
- Rolling-wave planning: W0–W2 tickets are **complete** (implementation-ready); W3 tickets are **drafts** with explicit E0 and preflight dependencies; W4–W7 tickets are **provisional** and are promoted to complete only after the results they depend on exist.
- Stable identifiers: `T-<SPEC>-n` (roadmap) and `AI-nn` (AI repo). File numbers may grow; identifiers never change.

## 1. Ticket inventory by repository and wave

### roadmap

| Wave | File | Ticket | Title | Type | Maturity |
|---|---|---|---|---|---|
| W0 | [01](issues/01-matrix-rows-and-overlap-groups.md) | T-OCO-2 | Tool-matrix rows and overlap groups before any trial | implementation | complete |
| W1 | [02](issues/02-agentkit-skeleton-and-boundary-lint.md) | T-DET-1 | agentkit skeleton and boundary lint | implementation | complete |
| W1 | [03](issues/03-run-task-experiment-schemas.md) | T-MET-1 | Schemas: run record, task, experiment, manifest, results | implementation | complete |
| W1 | [04](issues/04-benchmark-isolation.md) | T-TOK-ISO | Benchmark isolation: implement and qualify (Bubblewrap preferred) | implementation | complete |
| W1 | [05](issues/05-experiment-runner.md) | T-MET-3 | Experiment runner: archive clone, isolation, profiles, interleaving, canary | implementation | complete |
| W1 | [06](issues/06-evaluator-harness.md) | T-MET-4 | Evaluator harness with scope, protected-file and asset-contract checks | implementation | complete |
| W1 | [07](issues/07-ledger-consumer.md) | T-TOK-LEDGER | Consume the AI token-ledger JSON through a configured path | implementation | complete |
| W1 | [08](issues/08-collectors.md) | T-MET-2 | Collectors: OpenCode DB and export, ledger, resource sampler | implementation | complete |
| W1 | [09](issues/09-evidence-archive-and-trace-check.md) | T-TOK-EVD | Evidence manifests, retention, archive, recovery and trace-check | implementation | complete |
| W1 | [10](issues/10-security-preflight.md) | T-TOK-PF | Security and isolation preflight PF: implementation and first record | implementation | complete |
| W2 | [11](issues/11-analysis-and-gate-generator.md) | T-MET-5 | Analysis: results.json, statistics and GATE.md generator | implementation | complete |
| W2 | [12](issues/12-verify-c17-unknowns.md) | T-MET-6 | Verify the C-17 measurement unknowns (qualification) | qualification | complete |
| W2 | [13](issues/13-task-instances-and-protected-manifests.md) | T-JQS-1 | Task schema instances, protected-file manifests and fixture storage | implementation | complete |
| W2 | [14](issues/14-historical-tasks-h01-h10.md) | T-JQS-2 | H tasks H01–H10: bases, evaluators, contamination strip, validity | implementation | complete |
| W2 | [15](issues/15-novel-tasks-n01-n07.md) | T-JQS-3 | N tasks N01–N07: owner briefs, acceptance first, frozen fixtures | implementation | complete |
| W2 | [16](issues/16-end-to-end-task-n08.md) | T-JQS-6 | N08 end-to-end novel asset task for E11 | implementation | complete |
| W2 | [17](issues/17-cross-project-tasks-c01-c03.md) | T-JQS-4 | C tasks C01–C03: pin, held-out evaluators, fixtures (C04 deferred) | implementation | complete |
| W2 | [18](issues/18-profiles-and-e0-profile.md) | T-OCO-1 | Profile mechanism and the E0 profile; answer the OCO-06 questions | implementation | complete |
| W2 | [19](issues/19-screening-dry-run.md) | T-TOK-DRY | Screening-suite dry run with a passing PF (W2 exit gate) | qualification | complete |
| W2c | [49](issues/49-dry-run-diagnostics.md) | T-TOK-DIAG | Dry-run diagnostic investigation (ticket 19 review) | analysis | implemented, awaits the review gate |
| W2c | [50](issues/50-request-lifecycle-and-reconciliation.md) | T-MET-8 | Request lifecycle, reconciliation classes and sampling per request | implementation | implemented, awaits the review gate |
| W2c | [51](issues/51-run-record-corrections.md) | T-MET-9 | Run-record corrections: time decomposition, provenance, tool-failure classes | implementation | implemented, awaits the review gate |
| W2c | [52](issues/52-baseline-analysis-budgets-and-stop-rules.md) | T-MET-10 | Baseline analysis, machine-time budgets and stopping rules | implementation | implemented, awaits the review gate |
| W2c | [53](issues/53-evaluator-log-completeness.md) | T-JQS-7 | Evaluator log completeness (`harness.mjs`), with no acceptance change | implementation | authorised (CPU only) |
| W2c | [56](issues/56-independent-evaluator-gates.md) | T-JQS-8 | Independent evaluator gate coverage: G-H3, G-H4, G-H5 and the review procedure | implementation | authorised (CPU only) |
| W2c | [54](issues/54-run-e0-s.md) | T-OCO-13 | Run E0-S (screening baseline) on JQS-S | qualification | proposed |
| W3 | [20](issues/20-run-e0.md) | T-OCO-3 | Run E0 (baseline) on JQS-Q and JQS-E2E | qualification | draft |
| W3 | [21](issues/21-e0-calibration-review.md) | T-JQS-5 | E0 difficulty calibration review | analysis | draft |
| W3 | [22](issues/22-threshold-calibration-and-freeze.md) | T-MET-7 | Threshold calibration and freeze before treatments | analysis | draft |
| W3 | [23](issues/23-run-e1.md) | T-OCO-4 | Run E1a–E1d and E1 (repo-config levers) → SEL-1 | qualification | draft |
| W3 | [55](issues/55-run-e8r-e8o.md) | T-OCO-14 | Run E8r and E8o (reasoning budget, output budget) against CFG-E0 | qualification | draft |
| W3 | [57](issues/57-run-e8b-compaction-policy.md) | T-OCO-15 | Run E8b (compaction policy) feasibility probes against CFG-E0 | qualification | draft |
| W3 | [58](issues/58-cfg-mve-recovery-path.md) | T-OCO-16 | Capability-floor recovery: the CFG-MVE feasibility workstream | analysis | draft (conditional) |
| W4 | [24](issues/24-run-e2-e3-e3h.md) | T-OCO-5 | Admission and E2 / E3 / E3h (E3r conditional) → SEL-2 | qualification | provisional |
| W4 | [25](issues/25-run-e4-e4c.md) | T-OCO-6 | Admission and E4 / E4c (retrieval) → SEL-3 | qualification | provisional |
| W4 | [26](issues/26-run-e5.md) | T-OCO-7 | Admission and E5 (Serena) → SEL-4 | qualification | provisional |
| W4 | [27](issues/27-profile-g-orchestrator.md) | T-DET-2 | Profile G: generic verification orchestrator | implementation | provisional |
| W4 | [28](issues/28-jarvis-check-catalogue.md) | T-DET-3 | Profile G: Jarvis check catalogue and parsers | implementation | provisional |
| W4 | [29](issues/29-profile-f-compiler.md) | T-DET-4 | Profile F: generic context compiler | implementation | provisional |
| W4 | [30](issues/30-jarvis-context-adapter.md) | T-DET-5 | Profile F: Jarvis context adapter | implementation | provisional |
| W4 | [31](issues/31-profile-h-runner.md) | T-DET-6 | Profile H: generic structured patch runner | implementation | provisional |
| W4 | [32](issues/32-jarvis-patch-ops.md) | T-DET-7 | Profile H: Jarvis patch-op catalogue | implementation | provisional |
| W5 | [33](issues/33-qualify-e7.md) | T-DET-8 | Qualify E7 (Profile G) | qualification | provisional |
| W5 | [34](issues/34-qualify-e6-e6r.md) | T-DET-9 | Qualify E6 and E6r (Profile F) | qualification | provisional |
| W5 | [35](issues/35-qualify-e7h.md) | T-DET-10 | Qualify E7h (Profile H) | qualification | provisional |
| W5 | [36](issues/36-freeze-sel-5.md) | T-DET-11 | DET selection: freeze SEL-5 | analysis | provisional |
| W5 | [37](issues/37-agentkit-batch.md) | T-RES-1 | Profile I: generic bounded batch runner | implementation | provisional |
| W5 | [38](issues/38-qualify-e7i.md) | T-RES-2 | Qualify E7i (Profile I) | qualification | provisional |
| W5 | [39](issues/39-run-e8.md) | T-OCO-8 | Run E8, E8t, E8m, E8c (output and loop controls) | qualification | provisional |
| W5 | [40](issues/40-freeze-sel-6.md) | T-OCO-11 | Freeze SEL-6 | analysis | provisional |
| W6 | [41](issues/41-delegation-jobs.md) | T-RES-3 | Profile J: delegation jobs, phase gate, Jarvis job catalogue | implementation | provisional |
| W6 | [42](issues/42-qualify-e10.md) | T-RES-4 | Qualify E10 (Profile J), all four modes | qualification | provisional |
| W6 | [43](issues/43-run-e9b.md) | T-OCO-12 | Run E9b: end-to-end Jarvis with the E9a winner | qualification | provisional |
| W6 | [44](issues/44-run-e11-integrated.md) | T-TOK-E11 | Freeze SEL-final and run E11 (integrated) on JQS-Q plus N08 | qualification | provisional |
| W6 | [45](issues/45-cross-project-x1.md) | T-TOK-X1 | X1 cross-project validation and extraction-gate reviews | qualification | provisional |
| W6 | [46](issues/46-adopt-keeps.md) | T-OCO-9 | Adopt KEEPs into the repo config; fix C-1 comments | implementation | provisional |
| W6 | [47](issues/47-cloud-cohort-cl.md) | T-OCO-10 | CL cloud cohort (only if authorised) | qualification | provisional |
| W7 | [48](issues/48-matrix-lifecycle-and-aos-promotion.md) | T-TOK-UPS | Matrix rows, tool lifecycle and the AOS promotion packet | implementation | provisional |

### AI

| Wave | File | Ticket | Title | Type | Maturity |
|---|---|---|---|---|---|
| W0 | AI 18 | AI-18 | OPS-1: workstation configuration remediation (OpenCode permissions, claude-mem observer) | operational | complete |
| W1 | AI 11 | AI-11 | Token-ledger JSON output | implementation | complete |
| W1 | AI 19 | AI-19 | GPU exclusivity lock helper | implementation | complete |
| W2 | AI 12 | AI-12 | Speculative-decoding compatibility probes (E9a pre-gate) | qualification | complete |
| W3 | AI 13 | AI-13 | E9a.0–E9a.3 measurements (baseline, MTP, n-gram, prompt lookup) | qualification | draft |
| W5 | AI 14 | AI-14 | E9a.4 separate draft model (conditional) | qualification | provisional |
| W5 | AI 16 | AI-16 | Secondary serving test units for Profile J | implementation | provisional |
| W5 | AI 17 | AI-17 | Thread-pinning test profile (for RES-I-12) | qualification | provisional |
| W6 | AI 15 | AI-15 | Speculative test-profile handoff for E9b | implementation | provisional |

Totals: 67 tickets. roadmap 58 (complete 19, authorised 6, proposed 1, draft 7, provisional 25); AI 9 (complete 4, draft 1, provisional 4).
By type: analysis 6, implementation 36, operational 1, qualification 24.

## 2. Cross-repository dependency graph

Arrows point from a prerequisite to the ticket that needs it. AI nodes are drawn with a double border. External conditions (owner approvals, installs, partner registration) are listed in §9, not drawn.

```mermaid
flowchart LR
  subgraph W0["W0 (complete)"]
    T_OCO_2["T-OCO-2"]
    AI_18[["AI-18"]]
  end
  subgraph W1["W1 (complete)"]
    T_DET_1["T-DET-1"]
    T_MET_1["T-MET-1"]
    T_TOK_ISO["T-TOK-ISO"]
    T_MET_3["T-MET-3"]
    T_MET_4["T-MET-4"]
    T_TOK_LEDGER["T-TOK-LEDGER"]
    T_MET_2["T-MET-2"]
    T_TOK_EVD["T-TOK-EVD"]
    T_TOK_PF["T-TOK-PF"]
    AI_11[["AI-11"]]
    AI_19[["AI-19"]]
  end
  subgraph W2["W2 (complete)"]
    T_MET_5["T-MET-5"]
    T_MET_6["T-MET-6"]
    T_JQS_1["T-JQS-1"]
    T_JQS_2["T-JQS-2"]
    T_JQS_3["T-JQS-3"]
    T_JQS_6["T-JQS-6"]
    T_JQS_4["T-JQS-4"]
    T_OCO_1["T-OCO-1"]
    T_TOK_DRY["T-TOK-DRY"]
    AI_12[["AI-12"]]
  end
  subgraph W2c["W2c (corrective increment)"]
    T_TOK_DIAG["T-TOK-DIAG"]
    T_MET_8["T-MET-8"]
    T_MET_9["T-MET-9"]
    T_MET_10["T-MET-10"]
    T_JQS_7["T-JQS-7"]
    T_JQS_8["T-JQS-8"]
    T_OCO_13["T-OCO-13"]
  end
  subgraph W3["W3 (draft)"]
    T_OCO_3["T-OCO-3"]
    T_JQS_5["T-JQS-5"]
    T_MET_7["T-MET-7"]
    T_OCO_4["T-OCO-4"]
    T_OCO_14["T-OCO-14"]
    T_OCO_15["T-OCO-15"]
    T_OCO_16["T-OCO-16"]
    AI_13[["AI-13"]]
  end
  subgraph W4["W4 (provisional)"]
    T_OCO_5["T-OCO-5"]
    T_OCO_6["T-OCO-6"]
    T_OCO_7["T-OCO-7"]
    T_DET_2["T-DET-2"]
    T_DET_3["T-DET-3"]
    T_DET_4["T-DET-4"]
    T_DET_5["T-DET-5"]
    T_DET_6["T-DET-6"]
    T_DET_7["T-DET-7"]
  end
  subgraph W5["W5 (provisional)"]
    T_DET_8["T-DET-8"]
    T_DET_9["T-DET-9"]
    T_DET_10["T-DET-10"]
    T_DET_11["T-DET-11"]
    T_RES_1["T-RES-1"]
    T_RES_2["T-RES-2"]
    T_OCO_8["T-OCO-8"]
    T_OCO_11["T-OCO-11"]
    AI_14[["AI-14"]]
    AI_16[["AI-16"]]
    AI_17[["AI-17"]]
  end
  subgraph W6["W6 (provisional)"]
    T_RES_3["T-RES-3"]
    T_RES_4["T-RES-4"]
    T_OCO_12["T-OCO-12"]
    T_TOK_E11["T-TOK-E11"]
    T_TOK_X1["T-TOK-X1"]
    T_OCO_9["T-OCO-9"]
    T_OCO_10["T-OCO-10"]
    AI_15[["AI-15"]]
  end
  subgraph W7["W7 (provisional)"]
    T_TOK_UPS["T-TOK-UPS"]
  end
  T_DET_1 --> T_MET_1
  T_DET_1 --> T_TOK_ISO
  T_MET_1 --> T_MET_3
  T_TOK_ISO --> T_MET_3
  AI_19 --> T_MET_3
  T_MET_1 --> T_MET_4
  AI_11 --> T_TOK_LEDGER
  T_DET_1 --> T_TOK_LEDGER
  T_MET_1 --> T_MET_2
  T_TOK_LEDGER --> T_MET_2
  T_MET_1 --> T_TOK_EVD
  T_TOK_ISO --> T_TOK_PF
  T_MET_3 --> T_TOK_PF
  T_MET_2 --> T_MET_5
  T_MET_2 --> T_MET_6
  T_TOK_PF --> T_MET_6
  T_MET_1 --> T_JQS_1
  T_JQS_1 --> T_JQS_2
  T_MET_3 --> T_JQS_2
  T_MET_4 --> T_JQS_2
  T_JQS_1 --> T_JQS_3
  T_MET_4 --> T_JQS_3
  T_JQS_3 --> T_JQS_6
  T_JQS_1 --> T_JQS_4
  T_MET_4 --> T_JQS_4
  T_MET_3 --> T_OCO_1
  T_TOK_PF --> T_OCO_1
  T_TOK_PF --> T_TOK_DRY
  T_OCO_1 --> T_TOK_DRY
  T_JQS_2 --> T_TOK_DRY
  T_JQS_3 --> T_TOK_DRY
  T_JQS_6 --> T_TOK_DRY
  T_JQS_4 --> T_TOK_DRY
  T_MET_2 --> T_TOK_DRY
  T_MET_5 --> T_TOK_DRY
  T_MET_6 --> T_TOK_DRY
  T_TOK_EVD --> T_TOK_DRY
  T_TOK_DRY --> T_OCO_3
  T_TOK_DRY --> T_TOK_DIAG
  T_TOK_DRY --> T_MET_8
  T_TOK_DRY --> T_JQS_7
  T_MET_8 --> T_MET_9
  T_MET_9 --> T_MET_10
  T_TOK_DIAG --> T_OCO_13
  T_MET_8 --> T_OCO_13
  T_MET_9 --> T_OCO_13
  T_MET_10 --> T_OCO_13
  T_JQS_7 --> T_OCO_13
  T_JQS_7 --> T_JQS_8
  T_JQS_8 --> T_OCO_13
  T_JQS_8 --> T_OCO_3
  AI_19 --> T_OCO_13
  T_OCO_13 --> T_OCO_3
  T_OCO_13 --> T_OCO_14
  T_MET_7 --> T_OCO_14
  T_OCO_14 --> T_OCO_8
  T_TOK_DIAG --> T_OCO_15
  T_OCO_13 --> T_OCO_15
  T_OCO_15 --> T_OCO_8
  T_OCO_13 --> T_OCO_16
  T_OCO_3 --> T_JQS_5
  T_JQS_5 --> T_MET_7
  T_MET_7 --> T_OCO_4
  T_OCO_4 --> T_OCO_5
  T_OCO_2 --> T_OCO_5
  T_OCO_5 --> T_OCO_6
  T_OCO_6 --> T_OCO_7
  T_DET_1 --> T_DET_2
  T_MET_1 --> T_DET_2
  T_DET_2 --> T_DET_3
  T_JQS_1 --> T_DET_3
  T_DET_1 --> T_DET_4
  T_MET_1 --> T_DET_4
  T_DET_4 --> T_DET_5
  T_DET_3 --> T_DET_5
  T_DET_1 --> T_DET_6
  T_OCO_2 --> T_DET_6
  T_DET_6 --> T_DET_7
  T_JQS_1 --> T_DET_7
  T_DET_3 --> T_DET_8
  T_OCO_7 --> T_DET_8
  T_DET_5 --> T_DET_9
  T_OCO_7 --> T_DET_9
  T_DET_7 --> T_DET_10
  T_DET_3 --> T_DET_10
  T_OCO_7 --> T_DET_10
  T_DET_8 --> T_DET_11
  T_DET_9 --> T_DET_11
  T_DET_10 --> T_DET_11
  T_DET_1 --> T_RES_1
  T_MET_1 --> T_RES_1
  T_RES_1 --> T_RES_2
  T_DET_3 --> T_RES_2
  T_DET_5 --> T_RES_2
  T_DET_11 --> T_RES_2
  AI_17 --> T_RES_2
  T_DET_11 --> T_OCO_8
  AI_16 --> T_OCO_8
  T_OCO_8 --> T_OCO_11
  T_RES_2 --> T_OCO_11
  T_RES_1 --> T_RES_3
  AI_16 --> T_RES_3
  T_RES_3 --> T_RES_4
  T_OCO_11 --> T_RES_4
  AI_15 --> T_OCO_12
  T_OCO_11 --> T_OCO_12
  T_RES_4 --> T_TOK_E11
  T_OCO_12 --> T_TOK_E11
  T_JQS_6 --> T_TOK_E11
  T_JQS_4 --> T_TOK_X1
  T_OCO_11 --> T_TOK_X1
  T_TOK_E11 --> T_OCO_9
  T_TOK_PF --> T_OCO_10
  T_MET_7 --> T_OCO_10
  T_TOK_X1 --> T_TOK_UPS
  T_OCO_9 --> T_TOK_UPS
  AI_11 --> AI_12
  AI_19 --> AI_12
  AI_12 --> AI_13
  AI_13 --> AI_14
  AI_13 --> AI_15
  AI_14 --> AI_15
  AI_11 --> AI_16
  AI_19 --> AI_16
  AI_19 --> AI_17
```

Text form (ticket ← prerequisites):

| Ticket | Wave | Prerequisites | External blocking conditions |
|---|---|---|---|
| T-OCO-2 | W0 | — | — |
| AI-18 | W0 | — | Investigation (read-only) may start on implementation authorisation; every configuration change needs its own explicit owner authorisation, listing the files to change. |
| T-DET-1 | W1 | — | — |
| T-MET-1 | W1 | T-DET-1 | — |
| T-TOK-ISO | W1 | T-DET-1 | Any package install (for example `bubblewrap`) or system security change (a dedicated Unix user, sysctl such as `kernel.unprivileged_userns_clone`, AppArmor profile) is a separately owner-approved operational step |
| T-MET-3 | W1 | T-MET-1, T-TOK-ISO, AI-19 | — |
| T-MET-4 | W1 | T-MET-1 | — |
| T-TOK-LEDGER | W1 | AI-11, T-DET-1 | — |
| T-MET-2 | W1 | T-MET-1, T-TOK-LEDGER | — |
| T-TOK-EVD | W1 | T-MET-1 | — |
| T-TOK-PF | W1 | T-TOK-ISO, T-MET-3 | — |
| AI-11 | W1 | — | — |
| AI-19 | W1 | — | — |
| T-MET-5 | W2 | T-MET-2 | — |
| T-MET-6 | W2 | T-MET-2, T-TOK-PF | — |
| T-JQS-1 | W2 | T-MET-1 | — |
| T-JQS-2 | W2 | T-JQS-1, T-MET-3, T-MET-4 | — |
| T-JQS-3 | W2 | T-JQS-1, T-MET-4 | Owner approval of the completed N01 and N04 design briefs (JQS-09) before acceptance criteria are frozen; owner acceptance of each frozen fixture implementation (JQS-ACC-01). |
| T-JQS-6 | W2 | T-JQS-3 | — |
| T-JQS-4 | W2 | T-JQS-1, T-MET-4 | — |
| T-OCO-1 | W2 | T-MET-3, T-TOK-PF | — |
| T-TOK-DRY | W2 | T-TOK-PF, T-OCO-1, T-JQS-2, T-JQS-3, T-JQS-6, T-JQS-4, T-MET-2, T-MET-5, T-MET-6, T-TOK-EVD | — |
| T-TOK-DIAG | W2c | T-TOK-DRY | The independent second pass over the reasoning waits for the owner's reviewer: raw session content stays local. |
| T-MET-8 | W2c | T-TOK-DRY | — |
| T-MET-9 | W2c | T-MET-8 | — |
| T-MET-10 | W2c | T-MET-9 | — |
| T-JQS-7 | W2c | T-TOK-DRY | — |
| T-JQS-8 | W2c | T-JQS-7 | — |
| T-OCO-13 | W2c | T-TOK-DIAG, T-MET-8, T-MET-9, T-MET-10, T-JQS-7, T-JQS-8, AI-19 | The corrective increment has passed its review gate.; Configuration provenance, reconciliation and request coverage in place.; Every applicable hard gate operational.; The permanent GPU lock qualified (INF-38).; A passing PF in the same boot.; Resource exclusivity.; The owner decides on N07 version 2 (ticket 49 found N07 invalid under CFG-E0 as written).; The workspace holds the task's dependencies at the agent's start (JQS-08), with a canary.; The gates and the review packet run inside the policy sandbox.; The owner authorises the execution window. |
| AI-12 | W2 | AI-11, AI-19 | — |
| T-OCO-3 | W3 | T-TOK-DRY, T-OCO-13, T-JQS-8 | A passing PF in the same boot as the runs (MET-PRO-10, TOK-SEC-13).; GPU-exclusive window; no AI E9a ticket running (INF-38).; The trim decided at the E0-S review (OCO-17); never the 100-run design.; No severe floor in E0-S, or the CFG-MVE path first. |
| T-JQS-5 | W3 | T-OCO-3 | — |
| T-MET-7 | W3 | T-JQS-5 | — |
| T-OCO-4 | W3 | T-MET-7 | A passing PF in the same boot.; GPU-exclusive window (INF-38). |
| T-OCO-14 | W3 | T-OCO-13, T-MET-7 | A passing PF in the same boot.; GPU-exclusive window (INF-38). |
| T-OCO-15 | W3 | T-TOK-DIAG, T-OCO-13 | A passing PF in the same boot.; GPU-exclusive window (INF-38).; Each arm verified as supported by OpenCode 2.4.5. |
| T-OCO-16 | W3 | T-OCO-13 | A severe floor in E0-S (SR-4), or the owner's request.; The owner's authorisation. |
| AI-13 | W3 | AI-12 | E0 dependency: none (TOK-ARC-03; the prompt set is built in this repo).; Preflight: AI ticket 12's COMPATIBLE verdicts are the pre-gate; INCOMPATIBLE modes are not measured.; GPU-exclusive window (INF-37/38). |
| T-OCO-5 | W4 | T-OCO-4, T-OCO-2 | Third-party admission record before any install (TOK-SEC-05); MCP audit (TOK-SEC-06); installs only into the arm prefix, after separate install approval. |
| T-OCO-6 | W4 | T-OCO-5 | Third-party admission record before any install (TOK-SEC-05); MCP audit (TOK-SEC-06); installs only into the arm prefix, after separate install approval. |
| T-OCO-7 | W4 | T-OCO-6 | Third-party admission record before any install (TOK-SEC-05); MCP audit (TOK-SEC-06); installs only into the arm prefix, after separate install approval. |
| T-DET-2 | W4 | T-DET-1, T-MET-1 | — |
| T-DET-3 | W4 | T-DET-2, T-JQS-1 | — |
| T-DET-4 | W4 | T-DET-1, T-MET-1 | — |
| T-DET-5 | W4 | T-DET-4, T-DET-3 | — |
| T-DET-6 | W4 | T-DET-1, T-OCO-2 | ts-morph or tree-sitter dependency only after TOK-SEC-05 admission and owner approval. |
| T-DET-7 | W4 | T-DET-6, T-JQS-1 | — |
| T-DET-8 | W5 | T-DET-3, T-OCO-7 | — |
| T-DET-9 | W5 | T-DET-5, T-OCO-7 | — |
| T-DET-10 | W5 | T-DET-7, T-DET-3, T-OCO-7 | — |
| T-DET-11 | W5 | T-DET-8, T-DET-9, T-DET-10 | — |
| T-RES-1 | W5 | T-DET-1, T-MET-1 | — |
| T-RES-2 | W5 | T-RES-1, T-DET-3, T-DET-5, T-DET-11, AI-17 | — |
| T-OCO-8 | W5 | T-DET-11, T-OCO-14, T-OCO-15, AI-16 | Third-party admission record before any install (TOK-SEC-05); MCP audit (TOK-SEC-06); installs only into the arm prefix, after separate install approval. |
| T-OCO-11 | W5 | T-OCO-8, T-RES-2 | — |
| AI-14 | W5 | AI-13 | Triggered only if INF-31…33 all give < 15% (calibrated) gain at 16–48K or are INCOMPATIBLE; otherwise closed as 'not triggered'.; Any download needs a manifest entry, sha256 and licence, and the tokenizer check first. |
| AI-16 | W5 | AI-11, AI-19 | The Qwen3-8B re-download needs a manifest entry and sha256 (deleted in ticket 08 cleanup). |
| AI-17 | W5 | AI-19 | — |
| T-RES-3 | W6 | T-RES-1, AI-16 | — |
| T-RES-4 | W6 | T-RES-3, T-OCO-11 | — |
| T-OCO-12 | W6 | AI-15, T-OCO-11 | — |
| T-TOK-E11 | W6 | T-RES-4, T-OCO-12, T-JQS-6 | — |
| T-TOK-X1 | W6 | T-JQS-4, T-OCO-11 | — |
| T-OCO-9 | W6 | T-TOK-E11 | — |
| T-OCO-10 | W6 | T-TOK-PF, T-MET-7 | Explicit owner authorisation of the cloud cohort with a data-flow declaration (TOK-SEC-04) |
| AI-15 | W6 | AI-13, AI-14 | Only if ticket 13 or 14 produced a KEEP; otherwise closed as 'no candidate'. |
| T-TOK-UPS | W7 | T-TOK-X1, T-OCO-9 | A partner registered in Agentic OS `engine/schema/partners.json` (B-2).; The AOS branch state resolved (TOK-UPS-07). |

## 3. Critical path

The longest prerequisite chain has 21 tickets:

T-DET-1 → T-MET-1 → T-MET-3 → T-TOK-PF → T-OCO-1 → T-TOK-DRY → T-OCO-3 → T-JQS-5 → T-MET-7 → T-OCO-4 → T-OCO-5 → T-OCO-6 → T-OCO-7 → T-DET-8 → T-DET-11 → T-OCO-8 → T-OCO-11 → T-RES-4 → T-TOK-E11 → T-OCO-9 → T-TOK-UPS

Every link is a hard dependency. The path runs through the instrument (agentkit, schemas, runner, PF), the baseline (dry run, E0, calibration, threshold freeze), the selection chain (SEL-1 … SEL-6), and the integrated experiment (E11) to adoption and promotion. Equal-length alternatives pass through T-TOK-ISO instead of T-MET-1 → T-MET-3. Within W0–W2 the critical sub-path is T-DET-1 → T-MET-1 / T-TOK-ISO → T-MET-3 → T-TOK-PF → T-OCO-1 → T-TOK-DRY. Off the path but able to delay it: T-JQS-3 (owner approval of the N01/N04 briefs) and AI 11 (via T-TOK-LEDGER → T-MET-2).

## 4. Parallelisable workstreams

| Stream | Tickets | Can run in parallel with | Constraint |
|---|---|---|---|
| S1 Instrument (roadmap agentkit) | T-DET-1, T-MET-1, T-TOK-ISO, T-MET-3, T-MET-4, T-MET-2, T-TOK-LEDGER, T-TOK-EVD, T-TOK-PF, T-MET-5, T-MET-6 | S2, S3, S4, S6 | CPU only until T-MET-6 |
| S2 Suite authoring (roadmap) | T-JQS-1, T-JQS-2, T-JQS-3, T-JQS-6, T-JQS-4 | S1 after T-MET-1; S3; S4 | owner approval of N01/N04 briefs; browser checks one at a time |
| S3 Inference (AI, independent) | AI 11, AI 19, AI 12 → AI 13 → AI 14 → AI 15; AI 16, AI 17 | everything, except in GPU windows | GPU-exclusive via AI 19; never during a roadmap measured run |
| S4 Matrix (roadmap) | T-OCO-2 | everything | text only |
| S5 OCO selection chain | T-OCO-3 → T-JQS-5 → T-MET-7 → T-OCO-4 → T-OCO-5 → T-OCO-6 → T-OCO-7 | S6 implementation; S3 outside GPU windows | strictly sequential (each SEL-k is the next control) |
| S6 DET/RES implementation | T-DET-2…7, T-RES-1, T-RES-3 | S5 | CPU only; may be pulled forward into W2–W3 once promoted to complete, because their only prerequisites are W1 tickets (T-DET-1, T-MET-1, T-JQS-1, T-OCO-2) and AI 16 for T-RES-3 |
| S7 Operations (AI) | AI 18 (OPS-1) | everything | read-only investigation; changes need separate authorisation |

## 5. Implementation-ready tickets (W0–W2, complete)

- [01](issues/01-matrix-rows-and-overlap-groups.md) **T-OCO-2** (roadmap, W0, implementation): Tool-matrix rows and overlap groups before any trial. Requirements: OCO-02, TOK-UPS-05.
- [02](issues/02-agentkit-skeleton-and-boundary-lint.md) **T-DET-1** (roadmap, W1, implementation): agentkit skeleton and boundary lint. Requirements: TOK-ARC-01, TOK-ARC-04, TOK-NFR-02, TOK-NFR-05, DET-ACC-02, MET-NFR-03.
- [03](issues/03-run-task-experiment-schemas.md) **T-MET-1** (roadmap, W1, implementation): Schemas: run record, task, experiment, manifest, results. Requirements: MET-RUN-01…06, MET-TSK-01…04, MET-PRO-03, TOK-ARC-02, TOK-NFR-01.
- [04](issues/04-benchmark-isolation.md) **T-TOK-ISO** (roadmap, W1, implementation): Benchmark isolation: implement and qualify (Bubblewrap preferred). Requirements: TOK-SEC-03, TOK-SEC-11…14, MET-CON-04, MET-CON-05.
- [05](issues/05-experiment-runner.md) **T-MET-3** (roadmap, W1, implementation): Experiment runner: archive clone, isolation, profiles, interleaving, canary. Requirements: MET-PRO-01, MET-PRO-02, MET-PRO-04…07, MET-PRO-11, MET-CON-01…03, MET-CON-06, MET-CON-07, TOK-SEC-02, TOK-SEC-07, MET-ACC-02, TOK-NFR-03.
- [06](issues/06-evaluator-harness.md) **T-MET-4** (roadmap, W1, implementation): Evaluator harness with scope, protected-file and asset-contract checks. Requirements: MET-PRO-08, MET-PRO-09, MET-TSK-03.
- [07](issues/07-ledger-consumer.md) **T-TOK-LEDGER** (roadmap, W1, implementation): Consume the AI token-ledger JSON through a configured path. Requirements: TOK-ARC-05, INF-11, TOK-ARC-03.
- [08](issues/08-collectors.md) **T-MET-2** (roadmap, W1, implementation): Collectors: OpenCode DB and export, ledger, resource sampler. Requirements: MET-RUN-03, MET-RUN-05, MET-RUN-06, MET-NFR-01, MET-NFR-02, TOK-NFR-04, MET-ACC-03.
- [09](issues/09-evidence-archive-and-trace-check.md) **T-TOK-EVD** (roadmap, W1, implementation): Evidence manifests, retention, archive, recovery and trace-check. Requirements: TOK-EVD-01…08, TOK-GOV-09.
- [10](issues/10-security-preflight.md) **T-TOK-PF** (roadmap, W1, implementation): Security and isolation preflight PF: implementation and first record. Requirements: TOK-SEC-01, TOK-SEC-02, TOK-SEC-07, TOK-SEC-10, TOK-SEC-13, MET-PRO-10, OCO-NFR-02, TOK-ACC-04.
- [11](issues/11-analysis-and-gate-generator.md) **T-MET-5** (roadmap, W2, implementation): Analysis: results.json, statistics and GATE.md generator. Requirements: MET-STA-01…05, MET-OUT-01…06, MET-COH-01, TOK-GOV-02, TOK-GOV-03, TOK-ACC-04, TOK-GOV-06.
- [12](issues/12-verify-c17-unknowns.md) **T-MET-6** (roadmap, W2, qualification): Verify the C-17 measurement unknowns (qualification). Requirements: MET-ACC-04, MET-PRO-07.
- [13](issues/13-task-instances-and-protected-manifests.md) **T-JQS-1** (roadmap, W2, implementation): Task schema instances, protected-file manifests and fixture storage. Requirements: JQS-01, JQS-06, JQS-08.
- [14](issues/14-historical-tasks-h01-h10.md) **T-JQS-2** (roadmap, W2, implementation): H tasks H01–H10: bases, evaluators, contamination strip, validity. Requirements: JQS-03, JQS-07, MET-TSK-04, JQS-ACC-01, JQS-ACC-03.
- [15](issues/15-novel-tasks-n01-n07.md) **T-JQS-3** (roadmap, W2, implementation): N tasks N01–N07: owner briefs, acceptance first, frozen fixtures. Requirements: JQS-02, JQS-04, JQS-05, JQS-09, JQS-ACC-04, MET-TSK-02.
- [16](issues/16-end-to-end-task-n08.md) **T-JQS-6** (roadmap, W2, implementation): N08 end-to-end novel asset task for E11. Requirements: JQS-10.
- [17](issues/17-cross-project-tasks-c01-c03.md) **T-JQS-4** (roadmap, W2, implementation): C tasks C01–C03: pin, held-out evaluators, fixtures (C04 deferred). Requirements: JQS-11, JQS-ACC-01.
- [18](issues/18-profiles-and-e0-profile.md) **T-OCO-1** (roadmap, W2, implementation): Profile mechanism and the E0 profile; answer the OCO-06 questions. Requirements: OCO-01, OCO-03…06, OCO-NFR-01, OCO-NFR-02.
- [19](issues/19-screening-dry-run.md) **T-TOK-DRY** (roadmap, W2, qualification): Screening-suite dry run with a passing PF (W2 exit gate). Requirements: MET-ACC-01, MET-ACC-02, JQS-ACC-01, JQS-ACC-03.
- AI 11 **AI-11** (AI, W1, implementation): Token-ledger JSON output. Requirements: INF-10, INF-11.
- AI 19 **AI-19** (AI, W1, implementation): GPU exclusivity lock helper. Requirements: INF-38, TOK-ARC-03.
- AI 12 **AI-12** (AI, W2, qualification): Speculative-decoding compatibility probes (E9a pre-gate). Requirements: INF-20, INF-21, TOK-GOV-08.
- AI 18 **AI-18** (AI, W0, operational): OPS-1: workstation configuration remediation (OpenCode permissions, claude-mem observer). Requirements: INF-70, TOK-SEC-08, TOK-SEC-09, TOK-GOV-08.

## 6. Draft and provisional tickets (W3–W7)

| Ticket | Repo | Wave | Maturity | Assumptions to confirm before promotion |
|---|---|---|---|---|
| T-OCO-3 | roadmap | W3 | draft | refined after T-TOK-DRY (machine-time forecast, task trims). |
| T-JQS-5 | roadmap | W3 | draft | refined after E0. |
| T-MET-7 | roadmap | W3 | draft | refined after E0. |
| T-OCO-4 | roadmap | W3 | draft | refined after E0 and the threshold freeze. |
| T-OCO-14 | roadmap | W3 | draft | refined after E0-S, ticket 49's candidate values and the threshold freeze. |
| T-OCO-15 | roadmap | W3 | draft | its arms are fixed by ticket 49's verification of OpenCode 2.4.5. |
| T-OCO-16 | roadmap | W3 | draft, conditional | prepared only after a severe floor in E0-S. |
| T-TOK-DIAG, T-MET-8, T-MET-9, T-MET-10, T-JQS-7, T-JQS-8 | roadmap | W2c | authorised (CPU only) | written in full; authorised by the owner's review of 2026-12-13. |
| T-OCO-13 | roadmap | W2c | proposed | scope approved; the execution window is authorised only after the increment's review gate. |
| T-OCO-5 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-6 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-7 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-2 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-3 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-4 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-5 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-6 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-7 | roadmap | W4 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-8 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-9 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-10 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-DET-11 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-RES-1 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-RES-2 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-8 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-11 | roadmap | W5 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-RES-3 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-RES-4 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-12 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-TOK-E11 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-TOK-X1 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-9 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-OCO-10 | roadmap | W6 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| T-TOK-UPS | roadmap | W7 | provisional | assumptions depend on earlier outcomes (SEL-k contents, E0 timing, threshold freeze) and are refined before the ticket is promoted to complete. |
| AI-13 | AI | W3 | draft | refined after ticket 12's compatibility verdicts. |
| AI-14 | AI | W5 | provisional | depends on ticket 13's outcomes. |
| AI-15 | AI | W6 | provisional | depends on E9a outcomes. |
| AI-16 | AI | W5 | provisional | scheduled for W5 when E8c/E10 approach. |
| AI-17 | AI | W5 | provisional | can run any time after ticket 19 in a GPU-exclusive window. |

## 7. Requirements-to-ticket coverage report

242 requirement IDs are defined across the seven specs (226 at Phase 3 plus 16 added for R-1…R-6, isolation, promotion and GPU exclusivity). Every one is covered by at least one ticket.

Requirements met by the ticket structure itself, also mapped to a concrete ticket:

- **TOK-GOV-06**: Every ticket carries a `Type:` line; implementation and qualification tickets are separate, and qualification DoDs accept REJECT.
- **TOK-GOV-07**: No ticket repeats a ticket 08 scenario or reopens ticket 09 (checked in AI 13 non-goals).
- **TOK-GOV-08**: No ticket changes the production inference profile or the global OpenCode config; AI tickets use `profiles/test/` only, and OPS-1 changes need separate authorisation.
- **TOK-NFR-03**: Every ticket that runs a model or GPU job carries the AI admission policy in its resource constraints.
- **TOK-ARC-03**: No AI ticket depends on a roadmap ticket (validated); roadmap consumes AI contracts (ledger JSON, GPU lock) by configured path.

### `spec.md`

| Requirement | Tickets |
|---|---|
| TOK-GOV-01 | T-OCO-4 |
| TOK-GOV-02 | T-MET-5 |
| TOK-GOV-03 | T-MET-5 |
| TOK-GOV-04 | T-OCO-5 |
| TOK-GOV-05 | T-DET-11, T-OCO-11 |
| TOK-GOV-06 | T-MET-5 |
| TOK-GOV-07 | AI-13 |
| TOK-GOV-08 | AI-12, AI-13, AI-18 |
| TOK-GOV-09 | T-TOK-EVD |
| TOK-GOV-10 | T-OCO-5, T-OCO-6, T-OCO-7, T-DET-9 (the deferred experiments; approved, OD-1) |
| TOK-GOV-11 | T-OCO-14, T-OCO-15, T-OCO-16 |
| TOK-ARC-01 | T-DET-1 |
| TOK-ARC-02 | T-MET-1 |
| TOK-ARC-03 | AI-19, T-TOK-LEDGER |
| TOK-ARC-04 | T-DET-1 |
| TOK-ARC-05 | T-TOK-LEDGER |
| TOK-NFR-01 | T-MET-1 |
| TOK-NFR-02 | T-DET-1 |
| TOK-NFR-03 | T-MET-3, T-RES-1 |
| TOK-NFR-04 | T-MET-2 |
| TOK-NFR-05 | T-DET-1 |
| TOK-ACC-01 | T-TOK-E11 |
| TOK-ACC-02 | T-TOK-E11 |
| TOK-ACC-03 | T-TOK-E11 |
| TOK-ACC-04 | T-MET-5, T-TOK-PF |
| TOK-ACC-05 | T-OCO-9 |
| TOK-SEC-01 | T-TOK-PF |
| TOK-SEC-02 | T-MET-3, T-TOK-PF |
| TOK-SEC-03 | T-TOK-ISO |
| TOK-SEC-04 | T-OCO-10 |
| TOK-SEC-05 | T-OCO-5 |
| TOK-SEC-06 | T-OCO-5 |
| TOK-SEC-07 | T-MET-3, T-TOK-PF |
| TOK-SEC-08 | AI-18 |
| TOK-SEC-09 | AI-18 |
| TOK-SEC-10 | T-TOK-PF |
| TOK-SEC-11 | T-TOK-ISO |
| TOK-SEC-12 | T-TOK-ISO |
| TOK-SEC-13 | T-TOK-ISO, T-TOK-PF |
| TOK-SEC-14 | T-TOK-ISO |
| TOK-EVD-01 | T-TOK-EVD |
| TOK-EVD-02 | T-TOK-EVD |
| TOK-EVD-03 | T-TOK-EVD |
| TOK-EVD-04 | T-TOK-EVD |
| TOK-EVD-05 | T-TOK-EVD |
| TOK-EVD-06 | T-TOK-EVD |
| TOK-EVD-07 | T-TOK-EVD |
| TOK-EVD-08 | T-TOK-EVD |
| TOK-UPS-01 | T-TOK-X1 |
| TOK-UPS-02 | T-TOK-X1 |
| TOK-UPS-03 | T-TOK-X1 |
| TOK-UPS-04 | T-TOK-X1 |
| TOK-UPS-05 | T-OCO-2, T-TOK-UPS |
| TOK-UPS-06 | T-TOK-UPS |
| TOK-UPS-07 | T-TOK-UPS |
| TOK-UPS-08 | T-TOK-UPS |

### `spec-methodology.md`

| Requirement | Tickets |
|---|---|
| MET-PRO-01 | T-MET-3 |
| MET-PRO-02 | T-MET-3 |
| MET-PRO-03 | T-MET-1 |
| MET-PRO-04 | T-MET-3 |
| MET-PRO-05 | T-MET-3 |
| MET-PRO-06 | T-MET-3 |
| MET-PRO-07 | T-MET-3, T-MET-6 |
| MET-PRO-08 | T-MET-4 |
| MET-PRO-09 | T-MET-4 |
| MET-PRO-10 | T-TOK-PF |
| MET-PRO-11 | T-MET-3 |
| MET-PRO-12 | T-OCO-3 |
| MET-PRO-13 | T-MET-8 |
| MET-PRO-14 | T-MET-10, T-OCO-13, T-OCO-14 |
| MET-PRO-15 | T-MET-10, T-OCO-13 |
| MET-PRO-16 | T-JQS-8, T-MET-10, T-OCO-13, T-OCO-3 |
| MET-PRO-17 | T-MET-10, T-OCO-13 |
| MET-PRO-18 | T-MET-9, T-MET-10, T-OCO-13 |
| MET-PRO-19 | T-OCO-14, T-OCO-15, T-OCO-16 |
| MET-PRO-20 | T-TOK-E11 |
| MET-CON-01 | T-MET-3 |
| MET-CON-02 | T-MET-3 |
| MET-CON-03 | T-MET-3 |
| MET-CON-04 | T-TOK-ISO |
| MET-CON-05 | T-TOK-ISO |
| MET-CON-06 | T-MET-3 |
| MET-CON-07 | T-MET-3 |
| MET-TSK-01 | T-MET-1 |
| MET-TSK-02 | T-JQS-3, T-MET-1 |
| MET-TSK-03 | T-MET-1, T-MET-4 |
| MET-TSK-04 | T-JQS-2, T-MET-1 |
| MET-RUN-01 | T-MET-1 |
| MET-RUN-02 | T-MET-1 |
| MET-RUN-03 | T-MET-1, T-MET-2 |
| MET-RUN-04 | T-MET-1 |
| MET-RUN-05 | T-MET-1, T-MET-2 |
| MET-RUN-06 | T-MET-1, T-MET-2 |
| MET-RUN-07 | T-MET-8 |
| MET-RUN-08 | T-MET-8, T-TOK-DIAG |
| MET-RUN-09 | T-MET-9 |
| MET-RUN-10 | T-MET-8, T-MET-9, T-OCO-13 |
| MET-RUN-11 | T-MET-9, T-OCO-13 |
| MET-RUN-12 | T-MET-9 |
| MET-OUT-01 | T-MET-5 |
| MET-OUT-02 | T-MET-5 |
| MET-OUT-03 | T-MET-5 |
| MET-OUT-04 | T-MET-5 |
| MET-OUT-05 | T-MET-5 |
| MET-OUT-06 | T-MET-5 |
| MET-OUT-07 | T-MET-10, T-OCO-5 |
| MET-STA-01 | T-MET-5 |
| MET-STA-02 | T-MET-5 |
| MET-STA-03 | T-MET-5 |
| MET-STA-04 | T-MET-5 |
| MET-STA-05 | T-MET-5 |
| MET-STA-06 | T-MET-7 |
| MET-STA-07 | T-MET-7 |
| MET-STA-08 | T-MET-10, T-OCO-4, T-OCO-5 |
| MET-STA-09 | T-MET-10 |
| MET-COH-01 | T-MET-5 |
| MET-COH-02 | T-OCO-10 |
| MET-NFR-01 | T-MET-2 |
| MET-NFR-02 | T-MET-2 |
| MET-NFR-03 | T-DET-1 |
| MET-ACC-01 | T-TOK-DRY |
| MET-ACC-02 | T-MET-3, T-TOK-DRY |
| MET-ACC-03 | T-MET-2 |
| MET-ACC-04 | T-MET-6 |

### `spec-opencode.md`

| Requirement | Tickets |
|---|---|
| OCO-01 | T-OCO-1 |
| OCO-02 | T-OCO-2 |
| OCO-03 | T-OCO-1 |
| OCO-04 | T-OCO-1 |
| OCO-05 | T-OCO-1 |
| OCO-06 | T-OCO-1 |
| OCO-10 | T-OCO-3 |
| OCO-11 | T-OCO-4 |
| OCO-12 | T-OCO-4 |
| OCO-13 | T-OCO-4 |
| OCO-14 | T-OCO-4 |
| OCO-15 | T-OCO-4 |
| OCO-16 | T-OCO-13 |
| OCO-17 | T-OCO-3, T-OCO-13 |
| OCO-20 | T-OCO-5 |
| OCO-21 | T-OCO-5 |
| OCO-22 | T-OCO-5 |
| OCO-23 | T-OCO-5 |
| OCO-24 | T-OCO-5 |
| OCO-30 | T-OCO-6 |
| OCO-31 | T-OCO-6 |
| OCO-32 | T-OCO-6 |
| OCO-40 | T-OCO-7 |
| OCO-50 | T-OCO-8 |
| OCO-51 | T-OCO-8 |
| OCO-52 | T-OCO-8 |
| OCO-53 | T-OCO-8 |
| OCO-54 | T-OCO-14 |
| OCO-55 | T-OCO-14 |
| OCO-56 | T-TOK-DIAG, T-OCO-15 |
| OCO-57 | T-OCO-16 |
| OCO-60 | T-OCO-10 |
| OCO-NFR-01 | T-OCO-1 |
| OCO-NFR-02 | T-OCO-1, T-TOK-PF |
| OCO-ACC-01 | T-OCO-3 |
| OCO-ACC-02 | T-OCO-11 |
| OCO-ACC-03 | T-OCO-9 |

### `spec-deterministic.md`

| Requirement | Tickets |
|---|---|
| DET-F-01 | T-DET-4 |
| DET-F-02 | T-DET-4 |
| DET-F-03 | T-DET-4 |
| DET-F-04 | T-DET-4 |
| DET-F-05 | T-DET-4 |
| DET-F-06 | T-DET-4 |
| DET-F-07 | T-DET-4 |
| DET-F-08 | T-DET-4 |
| DET-F-09 | T-DET-4 |
| DET-F-10 | T-DET-4 |
| DET-F-11 | T-DET-4 |
| DET-F-12 | T-DET-4 |
| DET-F-13 | T-DET-4 |
| DET-F-30 | T-DET-9 |
| DET-F-31 | T-DET-9 |
| DET-G-01 | T-DET-2 |
| DET-G-02 | T-DET-2 |
| DET-G-03 | T-DET-2 |
| DET-G-04 | T-DET-2 |
| DET-G-05 | T-DET-2 |
| DET-G-06 | T-DET-2 |
| DET-G-07 | T-DET-2 |
| DET-G-08 | T-DET-2 |
| DET-G-09 | T-DET-2 |
| DET-G-10 | T-DET-2 |
| DET-G-11 | T-DET-2 |
| DET-G-12 | T-DET-2 |
| DET-G-13 | T-DET-2 |
| DET-G-14 | T-DET-2 |
| DET-G-30 | T-DET-8 |
| DET-H-01 | T-DET-6 |
| DET-H-02 | T-DET-6 |
| DET-H-03 | T-DET-6 |
| DET-H-04 | T-DET-6 |
| DET-H-05 | T-DET-6 |
| DET-H-06 | T-DET-6 |
| DET-H-07 | T-DET-6 |
| DET-H-08 | T-DET-6 |
| DET-H-09 | T-DET-6 |
| DET-H-10 | T-DET-6 |
| DET-H-30 | T-DET-10 |
| DET-H-31 | T-DET-10 |
| DET-ACC-01 | T-TOK-X1 |
| DET-ACC-02 | T-DET-1 |
| DET-ACC-03 | T-DET-5 |
| DET-ACC-04 | T-DET-3 |
| DET-ACC-05 | T-DET-7 |
| DET-ACC-06 | T-DET-11 |

### `spec-resources.md`

| Requirement | Tickets |
|---|---|
| RES-I-01 | T-RES-1 |
| RES-I-02 | T-RES-1 |
| RES-I-03 | T-RES-1 |
| RES-I-04 | T-RES-1 |
| RES-I-05 | T-RES-1 |
| RES-I-06 | T-RES-1 |
| RES-I-07 | T-RES-1 |
| RES-I-08 | T-RES-1 |
| RES-I-09 | T-RES-1 |
| RES-I-10 | T-RES-1 |
| RES-I-11 | T-RES-1 |
| RES-I-12 | T-RES-1 |
| RES-I-30 | T-RES-2 |
| RES-J-01 | T-RES-3 |
| RES-J-02 | T-RES-3 |
| RES-J-03 | T-RES-3 |
| RES-J-04 | T-RES-3 |
| RES-J-05 | T-RES-3 |
| RES-J-06 | T-RES-3 |
| RES-J-07 | T-RES-3 |
| RES-J-08 | T-RES-3 |
| RES-J-09 | T-RES-3 |
| RES-J-30 | T-RES-4 |
| RES-ACC-01 | T-RES-1 |
| RES-ACC-02 | T-RES-4 |

### `spec-jarvis-suite.md`

| Requirement | Tickets |
|---|---|
| JQS-01 | T-JQS-1 |
| JQS-02 | T-JQS-3 |
| JQS-03 | T-JQS-2 |
| JQS-04 | T-JQS-3 |
| JQS-05 | T-JQS-3 |
| JQS-06 | T-JQS-1 |
| JQS-07 | T-JQS-2 |
| JQS-08 | T-JQS-1 |
| JQS-09 | T-JQS-3 |
| JQS-10 | T-JQS-6, T-TOK-E11 |
| JQS-11 | T-JQS-4 |
| JQS-12 | T-JQS-7 |
| JQS-13 | T-JQS-8, T-OCO-13, T-OCO-3 |
| JQS-ACC-01 | T-JQS-2, T-JQS-4, T-TOK-DRY |
| JQS-ACC-02 | T-JQS-5 |
| JQS-ACC-03 | T-JQS-2, T-TOK-DRY |
| JQS-ACC-04 | T-JQS-3 |

### AI `artifacts/inference-optimisation/SPEC.md`

| Requirement | Tickets |
|---|---|
| INF-10 | AI-11 |
| INF-11 | AI-11, T-TOK-LEDGER |
| INF-20 | AI-12 |
| INF-21 | AI-12 |
| INF-30 | AI-13 |
| INF-31 | AI-13 |
| INF-32 | AI-13 |
| INF-33 | AI-13 |
| INF-34 | AI-14 |
| INF-35 | AI-13 |
| INF-36 | AI-13 |
| INF-37 | AI-13 |
| INF-38 | AI-19 |
| INF-40 | AI-15, T-OCO-12 |
| INF-50 | AI-16 |
| INF-51 | AI-17 |
| INF-70 | AI-18 |
| INF-60 | AI-13 |

### Experiments

| Experiment | Tickets |
|---|---|
| PF | T-TOK-DRY, T-TOK-PF |
| E0 | T-OCO-3 |
| E0-S | T-OCO-13 |
| E1a | T-OCO-4 |
| E1b | T-OCO-4 |
| E1c | T-OCO-4 |
| E1d | T-OCO-4 |
| E1 | T-OCO-4 |
| E2 | T-OCO-5 |
| E3 | T-OCO-5 |
| E3h | T-OCO-5 |
| E3r | T-OCO-5 |
| E4 | T-OCO-6 |
| E4c | T-OCO-6 |
| E5 | T-OCO-7 |
| E7 | T-DET-8 |
| E6 | T-DET-9 |
| E6r | T-DET-9 |
| E7h | T-DET-10 |
| E7i | T-RES-2 |
| E8 | T-OCO-8 |
| E8r | T-OCO-14 |
| E8o | T-OCO-14 |
| E8b.1–E8b.4 | T-OCO-15 |
| CFG-MVE | T-OCO-16 |
| E8t | T-OCO-8 |
| E8m | T-OCO-8 |
| E8c | T-OCO-8 |
| E10 | T-RES-4 |
| E9b | T-OCO-12 |
| E11 | T-TOK-E11 |
| X1 | T-TOK-X1 |
| CL | T-OCO-10 |
| E9a.0 | AI-13 |
| E9a.1 | AI-13 |
| E9a.2 | AI-13 |
| E9a.3 | AI-13 |
| E9a.4 | AI-14 |

### Profiles F–J (implementation and qualification)

| Profile | Implementation | Qualification |
|---|---|---|
| F | T-DET-4, T-DET-5 | T-DET-9 |
| G | T-DET-2, T-DET-3 | T-DET-8 |
| H | T-DET-6, T-DET-7 | T-DET-10 |
| I | T-RES-1 | AI-17, T-RES-2 |
| J | AI-16, T-RES-1, T-RES-3 | T-RES-4 |

### Tasks

| Tasks | Authored in | Run in |
|---|---|---|
| H01–H10 (historical) | T-JQS-2 | E0 and every JQS-Q experiment |
| N01–N07 (novel, frozen-fixture chaining) | T-JQS-3 | E0 and every JQS-Q experiment |
| N08 (novel, end-to-end, no frozen intermediates) | T-JQS-6 | E0 (calibration), E11 (T-TOK-E11) |
| C01, C02 (Agentic OS, initial candidates), C03 (AI, supplementary) | T-JQS-4 | E0 (C01, C02), X1 (T-TOK-X1), E11 |
| C04 (TS) | T-JQS-4 (recorded deferred) | reconsidered in T-TOK-X1 after generic qualification |

## 8. Validation

Checked by a generator script over the ticket data and the rendered files (to become `agentkit trace-check` in T-TOK-EVD):

- Requirement coverage: 242 defined, 242 covered, 0 uncovered; every cited requirement ID is defined.
- Every experiment in `spec.md` §9 (PF, E0–E11, X1, CL, E9a.0–4, E9b) is represented by at least one ticket.
- Profiles F–J each have at least one implementation and one qualification ticket.
- Tasks H01–H10, N01–N08 and C01–C03 are represented; C04 is represented as deferred.
- No undefined ticket reference in any rendered ticket; no dependency cycle; no ticket depends on a later wave.
- Every ticket has an owning repository and all fourteen required fields (header: identifier, repo, spec and requirements; sections: dependencies, objective, deliverables, scope, non-goals, acceptance tests, benchmark, resources, evidence, rollback, definition of done, upstream).
- Every W3 ticket is marked draft and every W4–W7 ticket provisional, with its assumptions stated.
- Gate placement: every ticket that runs agent sessions descends from T-TOK-ISO and T-TOK-PF; every roadmap treatment experiment descends from E0 (T-OCO-3) and the threshold freeze (T-MET-7); E0 descends from the dry run with a passing PF; every AI GPU ticket descends from the lock (AI 19); E9a measurements and the E9b handoff descend from the compatibility probes (AI 12); every adoption ticket (T-OCO-9, T-TOK-UPS, AI 15) descends from a qualification ticket.
- Dependency direction (TOK-ARC-03): no AI ticket depends on a roadmap ticket.

## 9. Remaining blockers and external conditions

| ID | Blocker | Blocks | Resolution |
|---|---|---|---|
| B-5 | Implementation authorisation | every ticket | owner |
| B-6 | Owner approval of the completed N01 and N04 briefs, and acceptance of frozen fixtures | T-JQS-3 → T-JQS-6, T-TOK-DRY, E0 | delivered first by T-JQS-3 |
| B-3 | Bubblewrap presence/compatibility; any install or Unix-user creation | T-TOK-ISO → PF → E0 | read-only compatibility test first; install or system change separately approved |
| B-4 | H10 base commit unresolved | H10 only | T-JQS-2 resolves or drops it |
| B-2 | Agentic OS partner registration and branch state | T-TOK-UPS (W7) only | does not block W0–W6 (TOK-UPS-08) |
| X-1 | Third-party tool installs per arm | T-OCO-5, T-OCO-6, T-OCO-7, T-OCO-8, T-DET-6 | admission record + separate install approval |
| X-2 | Cloud cohort authorisation | T-OCO-10 only | owner; otherwise closed as not authorised |
| X-3 | OPS-1 configuration changes | AI 18 changes only (not PF: TOK-SEC-10 proves non-inheritance independently) | separate owner authorisation per change set |
| X-4 | E9a.4 trigger; E9a KEEP | AI 14; AI 15 → T-OCO-12 | outcome-driven; "not triggered" / "no candidate" closes them |

## 10. Recommended implementation order (W0–W2)

1. AI-11 (AI); AI-18 (AI); AI-19 (AI); T-OCO-2 (roadmap); T-DET-1 (roadmap)
2. AI-12 (AI); T-MET-1 (roadmap); T-TOK-ISO (roadmap); T-TOK-LEDGER (roadmap)
3. T-MET-3 (roadmap); T-MET-4 (roadmap); T-MET-2 (roadmap); T-TOK-EVD (roadmap); T-JQS-1 (roadmap)
4. T-TOK-PF (roadmap); T-MET-5 (roadmap); T-JQS-2 (roadmap); T-JQS-3 (roadmap); T-JQS-4 (roadmap)
5. T-MET-6 (roadmap); T-JQS-6 (roadmap); T-OCO-1 (roadmap)
6. T-TOK-DRY (roadmap)

Steps on the same line are independent of each other and can run in parallel. Within a line, start with the item on the critical path (§3). Recommended first: T-OCO-2, AI 18 investigation (read-only), T-DET-1, AI 11 and AI 19. Then T-TOK-ISO early, because its compatibility result (and any install request) is the longest-lead external dependency. Then present the N01/N04 briefs from T-JQS-3 to the owner as soon as T-JQS-1 exists, so that approval overlaps with runner work.

## 11. Rolling-wave refinement rule

A draft or provisional ticket is promoted to complete only when: its prerequisites are resolved; its assumptions (listed in §6) are checked against their results; its scope, benchmark size and resource numbers are replaced by concrete values; and this file's validation (§8) passes again. Promotion is a ticket edit recorded under its `## Comments`.

## 12. Revision 1 (2026-12-13)

The ticket 19 review added a corrective increment (W2c) between W2 and W3, and the owner reviewed it the same day. `sequence-revision-1.md` holds the order of work, the machine-time budgets, the stopping rules and the owner's decisions. This file was edited by hand for both: the generator that wrote §1–§11 is not in the repository.

- **New tickets:** T-TOK-DIAG (49), T-MET-8 (50), T-MET-9 (51), T-MET-10 (52), T-JQS-7 (53), T-OCO-13 (54, E0-S) and T-OCO-14 (55, E8r and E8o) from the review; T-JQS-8 (56, the independent evaluator's gates), T-OCO-15 (57, E8b) and T-OCO-16 (58, CFG-MVE) from the owner's review.
- **Authorised:** tickets 49–53 and 56, CPU only, and AI-19 in its own repository. E0-S (54) is approved in scope and not authorised to run. Tickets 55, 57 and 58 are drafts.
- **Changed edges:** T-OCO-3 (E0) now also needs T-OCO-13 and T-JQS-8; T-OCO-8 (E8) now also needs T-OCO-14 and T-OCO-15. T-OCO-13 needs T-JQS-8 and AI-19: the permanent lock, with no stand-in deviation. T-JQS-8 follows T-JQS-7, because both pin the fixture references. No AI ticket depends on a roadmap ticket (TOK-ARC-03).
- **Critical path:** it runs T-TOK-DRY → T-MET-8 → T-MET-9 → T-MET-10 → T-OCO-13 → T-OCO-3, which makes it 25 tickets long. T-JQS-7 → T-JQS-8 → T-OCO-13 is two tickets and stays off it. The §3 text shows the path before the revision.
- **Requirements:** 27 revision-1 IDs, all add-only. From the review: MET-PRO-13…15, MET-RUN-07…09, MET-STA-08, MET-STA-09, MET-OUT-07, OCO-16, OCO-54, OCO-55, DET-H-31, JQS-12, TOK-GOV-10. From the owner's review: MET-PRO-16…19, MET-RUN-10…12, OCO-17, OCO-56, OCO-57, JQS-13, TOK-GOV-11. Each is covered in §7. That makes 269 defined, 251 of them in the roadmap specs.
- **Experiments:** E0-S, E8r, E8o, E8b.1–E8b.4 and the CFG-MVE feasibility workstream are added. E8b.5 names the feasibility probe of E8c's mechanism and adds no experiment. No identifier, control or requirement that existed before is changed.
- **Deferred (TOK-GOV-10, OD-1):** E3h, E3r, E4, E4c, E5 and E6r. Their tickets (24, 25, 26, 34) keep their edges and their controls.
- **Promoted work:** T-DET-2…7 (Profiles F, G and H) and the admission records of T-OCO-5 may start with the corrective increment, on the CPU, each on its own authorisation. They stay provisional until refined under §11.
- **AI repository:** the owner approved AI-19 as a prerequisite of E0-S and AI-13 for preparation and implementation, subject to its prerequisites (OD-6).
- **Checks after the edit:** `npm run trace-check` (251 defined, 0 missing, 0 undefined); every `Blocked by:` number names an existing ticket; no ticket depends on a later wave; the mermaid block parses; every new ticket has the fourteen required fields.
