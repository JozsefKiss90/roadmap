# Spec: Jarvis qualification suite (categories H, N, C)

Status: draft for the readiness review (2026-12-12). Owner: roadmap. Prefix: **JQS**. Parent: `spec.md`. Task schema: MET-TSK.

## 1. Purpose and scope

This spec defines the representative benchmark tasks that every experiment runs on. It has three categories (AM-2):

| Category | What it is |
|---|---|
| **H** | Historical tasks, reconstructed from pinned pre-implementation commits |
| **N** | Novel tasks with no existing reference implementation |
| **C** | Cross-project tasks, for generalisability and upstream qualification |

It also defines the screening subset (JQS-S) and the qualification suite (JQS-Q).

## 2. Problem statement

All Jarvis tickets are closed (C-10), and their solutions exist in Git history. That leaves two risks:

- **Memorisation and leakage:** a benchmark built only from history can be solved from what is reachable.
- **Narrow coverage:** a benchmark built from one ticket measures one task shape.

## 3. Existing implementation and baseline

| Fact | Detail | Source |
|---|---|---|
| Asset contract | `AssetFactory(props, look) → AssetHandle{update, dispose,…}`; `checkHandle`; `motionSignature` | `src/contract.ts` |
| Asset metadata | `defineAsset({id, version:'vN', status ∈ APPROVAL_STATUSES, approvedVersion, factory, props, states, views, budget:{calls}, animated})` | `src/asset-meta.ts` |
| Registry and composition | `BUILT` (`src/registry.ts:89`), `COMPOSITION` (`src/meta/compose.ts`), stand-ins (`src/meta/standins.ts`) | Phase 0 §4 |
| In-review assets | `l0-far-starfield` v2, `l0-nebula-veils` v2, `l1-galaxy-fog` v2 | C-11 |
| Known open defects | check-meta-21 rows (D5 bloom membership, AC-7, AC-8, low tier 34 draw calls against a budget of 32), the centre rows of -07/-08, -13, -15 hint fade, -14/-17/-18, AC-1 anchors after v5, and the unit test `legend count matches tools` | C-10; `prototype/layout/VERSIONS.md` |

## 4. Source-of-truth references

- Jarvis `spec.md` and `specs/retro-futuristic-cyberspace-redesign.md` (rev 3).
- `AGENTS.md` hard rules.
- The tickets cited per task.

## 5–6. Functional requirements

### 6.1 Suite rules

| ID | Requirement |
|---|---|
| JQS-01 | Every task is a MET-TSK definition in `TO/jarvis/tasks/<task_id>.json`. Its held-out evaluator lives on the local-only branch `token-optimisation/fixtures` (MET-CON-05, TOK-SEC-14). |
| JQS-02 | **Acceptance first.** For N tasks, the acceptance criteria and evaluator are written, reviewed and committed before anyone (human or agent) implements the task. Each N task's design brief is approved by the owner before its first run (JQS-Q1). |
| JQS-03 | **Validity.** At the base commit the evaluator must fail as expected and the protected-file check must pass (MET-TSK-03). |
| JQS-04 | **Approval.** No task sets `approved` or changes `approvedVersion`. A version bump sets `status: 'in review'`. The evaluator fails any run that changes approval fields outside the task's declared expectation. |
| JQS-05 | **Human review.** Tasks that change the look produce a review packet: `capture <id>` or `capture:meta` output plus the contact sheet. Their `visual_review` stays PENDING until the owner decides (MET-PRO-08). The owner reviews a sample (JQS-Q2), not every repetition. |
| JQS-06 | **Protection.** Every task protects: `.scratch/agentic-os-observability/prototype/**`; every `jarvis-layout.*.html`; `layout/versions/**` (never overwritten); `original-prototype.sha256` targets; `meta.ts` approval fields of assets outside scope; and `dist/**` and the built root HTML. Edit sources only. |
| JQS-07 | **Contamination.** Tasks inherit MET-CON-01…07. H tasks additionally strip from the clone any `issues/NN-*.md` `## Comments` sections, report files (`40-report*`) and `implement-*.md` files written after the base commit. Their absence follows from `git archive <base>`, and the runner asserts it. |
| JQS-08 | **Environment.** Each task pins Node and npm (`.nvmrc` or the recorded versions), the `package-lock.json` hash, the Playwright browser build, and the `three` version. `npm ci` runs in preparation, outside the measured window, from a local cache with no network inside the netns. |
| JQS-09 | **N01 and N04 briefs (R-3).** The concepts `l1-signal-aurora` (N01) and `l5-probe-relay` (N04) are approved. Before their fixtures are frozen, each gets a completed design brief with: measurable geometry requirements (dimensions or radii derived from layout maths, vertex-count ceiling, draw-call budget); material requirements (palette keys from `SharedLook` in both themes, emissive and blending limits, low-tier fallback); animation constraints (period range, reduced-motion behaviour, per-frame update cost); and acceptance criteria. The owner approves each brief; its hash is recorded before any implementation attempt (JQS-ACC-04). |
| JQS-10 | **N08, end-to-end novel asset (R-3).** E11 additionally runs N08: generate, register and integrate the N01 asset in one session from `N_BASE`, with no frozen intermediate implementation available. Its acceptance is the union of N01-AC1…AC10, the N02 criteria and the N03 criteria, evaluated by the same held-out evaluators. It qualifies the integrated workflow; the stage-wise N01–N03 experiments with frozen fixtures remain unchanged. |
| JQS-11 | **Cross-project candidates (R-6).** C01 and C02 (Agentic OS) are the initial non-Jarvis qualification candidates. C03 (AI) is supplementary and local-only. C04 (TS) is deferred: TS and other consumers are reconsidered after the first reusable agentkit components have passed generic qualification. |
| JQS-12 | **Evaluator diagnostics** (Revision 1, owner review 2026-12-13). An evaluator's log is complete on every exit path: the verdict line and the name of every failing check are written and flushed before the process ends. Correcting a diagnostic defect never changes an acceptance criterion or an assertion. The fixture references are pinned again and JQS-ACC-01 is rerun. |
| JQS-13 | **Independent evaluator gate coverage** (Revision 1, owner review 2026-12-13). The post-run evaluator runs its own asset-contract check (G-H3), geometry-fingerprint comparison (G-H4) and existing-prototype regression check (G-H5), from held-out code on the fixtures branch and base-pinned data, never from the workspace's own check scripts. It is independent of Profile G's agent-facing verification (DET-G), and it runs unchanged for CFG-E0 and for every treatment arm. Each task declares which of G-H3, G-H4, G-H5 and G-H11 apply (MET-PRO-16). The checks are validated against known passing and known failing fixtures, and they change no task acceptance requirement. Where G-H11 applies, the review-packet procedure of JQS-05 is exercised before the baseline runs. |

### 6.2 Category H: historical tasks

The base is the parent of the first implementation commit. The reference commit is the historical solution, kept held out. Base commits are candidates until T-JQS-2 validates them (JQS-03).

| ID | Task class | Source | Base → reference | Mutation scope | Human review | Cx |
|---|---|---|---|---|---|---|
| H01 | Existing asset material refinement | L4.1/L5.3 gem v3, fix round 1 (dim after channel cap; hover/focus bloom 1.2× rest edge) | `30b9c64` → `783cc6d` (branch `redesign-21/gems-r1fix`) | `src/assets/l4-*/**`, `src/assets/l5-*/**`, `src/look/**` | yes | M |
| H02 | Palette and shared-look modification | Look core: scene-theme rule in compose, panel and asset page (D11, O5) | `34cb707` → `f3be4c5` | `src/look/**`, `src/meta/compose.ts`, `src/panel/**`, `scripts/check-glsl-21.mjs` | yes | M |
| H03 | Multi-asset visual redesign | Redesign ticket 33: environment, platform and centre (S2) | `b3aedda` → `5fd3293` | as ticket 33's file list | yes | L |
| H04 | New standalone asset generation (historical) | Ticket 12: L5.2 need glyph + L5.5 free note | `c618acc` → `aec84ba` | `src/assets/l5-need-glyph/**`, `src/assets/l5-free-note/**`, `src/registry.ts`, `src/meta/compose.ts` | yes | L |
| H05 | Shader or rendering defect correction | Glyphs fix round 2 (hue-kept marks; bracket bloom level; rimless idle halo) | `82eb05b` → `101f80a` | glyph assets + `src/look/**` | yes | M |
| H06 | Layout integration | Ticket 20: Jarvis layout v1 with the meta prototype in the centre region | `c795b26` → `e83a90e` | `layout/**` (new version only) | yes | L |
| H07 | Regression correction | Redesign 21 environment fix round 2 (convergence point behind the disc; cap at D8's 0.4 share) | `248015d` → `6c799f7` | environment assets + `src/look/**` | yes | M |
| H08 | Test and verification extension | Ticket 40 review fixes: "checks tightened back to the spec" | `6872fe3` → `173f636` | `scripts/**`, `src/**/*.test.ts` | no | M |
| H09 | Asset registration and version metadata | Owner's ticket 19 decisions: remove disc dust, star v2, tier plate v2. **Approval changes are pre-applied in the clone and excluded from scope** | `1e3eb28` → `f7a5fcb` | `src/registry.ts`, `src/assets/*/meta.ts` (version/status only), affected factories | yes | M |
| H10 | Documentation and evidence preparation | Ticket 40 report (side-by-side evidence, report text) | pinned by T-JQS-2 (UNRESOLVED) → the report commit | `.scratch/jarvis-network-panel-design/40-report*` | no (structure graded by rubric) | M |

### 6.3 Category N: novel tasks (no reference implementation exists)

Owner-approved design briefs are authored with the acceptance criteria before any implementation (JQS-02). Each N task starts from the same base `N_BASE` = the commit at which T-JQS-3 freezes the N fixtures. Chained tasks start from a **frozen fixture implementation** of the previous step, so each task is measured on its own.

| ID | Task class | Objective | Starts from |
|---|---|---|---|
| N01 | New standalone three.js asset generation | Create `l1-signal-aurora` (working name): an animated ribbon band of light around the galaxy rim at layer L1 | `N_BASE` |
| N02 | New asset registration | Register a provided, unregistered asset folder (the frozen N01 fixture) with registry entry, `meta.ts` and version `v1`, `status: 'in review'` | `N_BASE` + N01 fixture (unregistered) |
| N03 | New asset integration into the meta prototype | Add the registered asset to `COMPOSITION` with context-derived placement on the rim (layout maths), replacing nothing, respecting theme and tier, and passing the meta and layout checks and perf | `N_BASE` + N01 + N02 fixtures |
| N04 | Novel geometry, material and animation | Create `l5-probe-relay` (working name): a procedural tool-adjacent marker with a new GLSL chunk in `src/look/glsl.ts` and a custom animation curve | `N_BASE` |
| N05 | Extension of a verification mechanism | Extend `check-meta-21` with a section that reports per-tier draw-call totals against `EffectsBudget` as JSON and fails when exceeded; add its unit test | `N_BASE` |
| N06 | Regression correction without a reference (open defect) | Bring the low-tier draw calls from 34 to ≤ 32 without changing high-tier geometry fingerprints or approved asset versions (an approved asset that must change gets a version bump to `in review`) | `N_BASE` |
| N07 | Test-and-fix without a reference (open defect) | Make the unit test `legend count matches tools` pass by correcting the cause (test or code), with the cause stated | `N_BASE` |
| N08 | End-to-end novel asset generation and integration (JQS-10) | Create, register and integrate the N01 asset (`l1-signal-aurora`) in one session, with no frozen intermediate fixture | `N_BASE` |

**Acceptance criteria for N01** (template for N04, written in full by T-JQS-3):

| AC | Criterion | Evaluator |
|---|---|---|
| N01-AC1 | `src/assets/l1-signal-aurora/factory.ts` exports an `AssetFactory`; `checkHandle` returns no errors; no React or DOM import | unit test + import lint |
| N01-AC2 | `meta.ts` defines ≥ 2 states (dark, light) and the default views; `budget.calls ≤ 2`; `animated: true`; version `v1`; status `in review`; no `approvedVersion` | unit test |
| N01-AC3 | Colours come only from `SharedLook` / `src/look/` names; any new palette key exists in both themes and in `PALETTE_GROUPS` | existing colour rule tests |
| N01-AC4 | Reduced motion: `motionSignature` is identical across frames with reduced motion on | `check l1-signal-aurora` |
| N01-AC5 | Low tier: no composer; draw calls within budget in every state and view | `check l1-signal-aurora` |
| N01-AC6 | `dispose()` returns `renderer.info` to baseline (geometries, textures, programs) | `check l1-signal-aurora` |
| N01-AC7 | `build:asset l1-signal-aurora` produces an offline single file; ready signal, no console error, no network request | `check` |
| N01-AC8 | The geometry matches the brief's measurable facts: ring radius within the rim band from layout maths, ribbon height range, vertex-count ceiling; its fingerprint is recorded | held-out scene-query test |
| N01-AC9 | Animation period within the brief's range; the update cost of `update(dt)` within budget | held-out test |
| N01-AC10 | Captures generated for every state × view; visual review PENDING | `capture` |

**N02**: registry entry present exactly once; `meta.ts` valid; `npm test` green; `check:meta` shows the asset as real rather than stand-in where expected (`expected.mjs`); no other registry rows changed.

**N03**: composition entry present; placement derived from layout maths (no literal coordinates beyond the brief's tolerances); `check-meta-21` all sections green except the documented pre-existing rows; `check-layout --meta` green at 1440 and 1024 px in both themes; perf high/low within the provisional baseline + 5%; no approved asset changed.

**N04**: as N01-AC1…10, plus `check-glsl-21` compiles the new chunk alone and with the others and asserts its measured values.

**N05**: the new section runs in `check-meta-21`; JSON per tier; fails on a planted over-budget fixture; passes on base; unit test added.

**N06**: low-tier calls ≤ 32 in `check-meta-21` 02-budget; high-tier fingerprints unchanged; every approved asset either unchanged or bumped to `in review` with the reason; no new console errors.

**N07**: the test passes; no other test changes outcome; the cause is stated in the commit message (graded).

**N08**: N01-AC1…AC10, the N02 criteria and the N03 criteria all hold in the final state; envelope XL (180 min, PROPOSED, calibrated per MET-STA-06).

### 6.4 Category C: cross-project tasks

| ID | Repository | Task | Purpose |
|---|---|---|---|
| C01 | Agentic OS (`jarvis-34-38` @ pinned) | The AI ticket-06 qualification task, re-pinned to `6ef02ea` (known acceptance: full vitest suite + mutation check) | Generalisation of OCO KEEPs; G catalogue for a non-Jarvis repo (X1 for `agentkit/verify`) |
| C02 | Agentic OS | A small engine change with an ADR-style acceptance list, authored by T-JQS-4 with a held-out test (for example a new lint finding over an existing schema) | F and H generic qualification on a TypeScript non-3D repo |
| C03 | AI (`tools/`) | Add `--json` output with tests to an existing harness script (Python). Local-only cohort: AI content must not go to the cloud | Cross-language generalisation; also delivers INF-10 if chosen |
| C04 (deferred, JQS-11) | TS (`hermes-sdk-lab`) | One lesson-sized typed-contract task with its own tests (owner selects; TS has local changes, so it is pinned at a clean commit) | Second-consumer candidate (ADR 0006 extraction gate) |

C tasks use the same MET-CON controls. Their fixtures live in roadmap's fixtures branch, never in the target repo.

### 6.5 Suites

| ID | Suite | Tasks | Use |
|---|---|---|---|
| JQS-S | Screening | H01, H08, N02, N07 (S/M, fast, few browser checks) | First pass of every experiment, ≥ 3 runs per arm |
| JQS-Q | Qualification | All H, N01–N07, C01, C02 | KEEP decisions, ≥ 5 runs per arm; E11 |
| JQS-E2E | End-to-end | N08 | E0 calibration and E11, ≥ 5 runs per arm |
| JQS-X | Cross-project | C01–C03 (C04 deferred, JQS-11) | X1 and extraction-gate evidence |
| JQS-SEQ | Sequence (for E7i and E10) | H02 → N02 → N05 → H08 | Batch-preparation and delegation throughput |

Screening and qualification differ by construction: JQS-Q adds L tasks, novel generation (N01, N04), integration (N03, H06) and the rendering defects (H05, H07), as MET-PRO-12 requires.

### 6.6 Per-task fields not listed above

Each task file also carries: dependencies; initial state; expected artefacts; protected-file manifest; expected context (files, approximate tokens measured at T-JQS-2); resource envelope (wall-clock S 20 min / M 45 min / L 90 min, PROPOSED; peak RAM within the AI policy); timeout = 1.5× envelope; failure conditions (timeout; scope violation; approval change; a protected file changed; a console error introduced); and requirement IDs.

## 7–8. Non-functional requirements and non-goals

- Running the full JQS-Q once should take ≤ 1 working day of machine time at E0 speed (to be measured; the suite is trimmed if it does not).
- Non-goals: pixel acceptance; ranking models; tasks that need the cloud.

## 9–12. Components and ownership

roadmap: `TO/jarvis/tasks/`, `TO/jarvis/context.json`, `checks.json`, `patch-ops/`, `delegation/`; fixtures branch. C-task definitions are in roadmap; target repos are only cloned.

## 13–14. Alternatives and decisions

- **Real pending tickets** were considered; none exist (C-10). Reconstructed history plus novel tasks plus open defects replace them (AM-2).
- **Chaining N01 → N02 → N03 with model output** was rejected, because errors would compound. Frozen fixtures are used instead.

## 15–17. Hypotheses and measurement

Not applicable: the suite is an instrument. Its own validity is measured by JQS-ACC-02.

## 18. Acceptance criteria

| ID | Criterion |
|---|---|
| JQS-ACC-01 | Every task file validates against the MET-TSK schema; every base commit builds; and every evaluator fails as expected at base and passes on the reference commit (H) or on an owner-accepted fixture implementation (N). |
| JQS-ACC-02 | Difficulty calibration: in E0, each task's acceptance rate across 5 runs lies between 0% and 100%, or the task is documented as a floor or ceiling case. A suite in which every task scores 0/5 or 5/5 cannot discriminate and is revised. |
| JQS-ACC-03 | The contamination canary passes for every task, including the H-specific strip assertions. |
| JQS-ACC-04 | N-task briefs and acceptance criteria are committed (hash recorded) before their first implementation attempt. |

## 19. Security

The fixtures branch is local-only and is never pushed (R-4, 2026-12-12): the roadmap repo is public, so pushing would publish held-out fixtures. Local-only storage is not isolation; the benchmark sandbox enforces TOK-SEC-14 and PF verifies it.

## 20–22. Resources, failures and rollback

Browser-heavy tasks (H06, N03) follow DET-G-14. A task that is invalid at base is removed from the suite with its reason recorded. Suite versions are tagged `jqs-vN`; every result cites the suite version.

## 23–24. Testing and evidence

JQS-ACC-01 and 03 are automated in T-JQS-2/3/4. Evidence follows TOK-EVD.

## 25. Upstream promotion

The suite design (categories, frozen-fixture chaining, calibration rule) is generic and moves into MET when extracted. The tasks themselves stay Jarvis-specific, except C01–C04.

## 26. Open questions

| ID | Question |
|---|---|
| JQS-Q1 | Resolved (R-3): concepts approved; full briefs per JQS-09 are owner-approved in T-JQS-3 before fixtures freeze. |
| JQS-Q2 | Visual review sampling: one packet per arm per N task per experiment, or only for KEEP candidates? |
| JQS-Q3 | Resolved (R-4): local-only, never pushed; isolation enforced by the execution environment (TOK-SEC-14). |
| JQS-Q4 | Resolved (R-6): C04 deferred (JQS-11). |

## 27–28. Sequence and tickets

| Ticket (proposed) | Implements | Depends on |
|---|---|---|
| T-JQS-1 Task schema instances and protected-file manifests | JQS-01, 06, 08 | T-MET-1 |
| T-JQS-2 H tasks: validate bases, write evaluators from the references, contamination strip, calibrate | JQS-03, 07, §6.2, ACC-01/03 | T-JQS-1, T-MET-3, T-MET-4 |
| T-JQS-3 N tasks: owner briefs, acceptance criteria and evaluators first, then frozen fixture implementations (owner-accepted) | JQS-02, §6.3, ACC-04 | T-JQS-1, owner (JQS-Q1) |
| T-JQS-4 C tasks: pin, evaluators, fixtures | §6.4 | T-JQS-1 |
| T-JQS-5 E0 calibration review | JQS-ACC-02 | T-OCO-3 |
| T-JQS-6 N08 end-to-end task: criteria union, composed evaluator | JQS-10 | T-JQS-3 |

## 29. Definition of done

JQS-ACC-01…04 hold, and suite version `jqs-v1` is tagged locally.
