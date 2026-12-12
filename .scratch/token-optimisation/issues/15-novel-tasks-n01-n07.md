# 15: N tasks N01–N07: owner briefs, acceptance first, frozen fixtures

Ticket: T-JQS-3
Type: implementation
Status: ready-for-human
Blocked by: 13, 06
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-jarvis-suite.md §6.3 (JQS-02, 04, 05, 09); MET-TSK-02
Requirements: JQS-02, JQS-04, JQS-05, JQS-09, JQS-ACC-04, MET-TSK-02
Tasks: N01, N02, N03, N04, N05, N06, N07
Authorisation: authorised by the owner (`/implement` of tickets 14–15, 2026-12-12)
Progress: briefs approved (2026-12-12) and committed (4f20ff9); N01–N08 evaluators committed (7c0a1cc) before any implementation, each failing at its base for its stated reason; fixtures for N01–N07 frozen on the fixtures branch (dacafe7, as patches in `fixtures/solutions/`); N01, N02 and N04–N07 pass their evaluators on them (`TO/runs/jqs-validity-2026-12-12/`). N03 on the GPU: AC1–AC3 pass; AC4 was amended to compare against a freshly measured base (owner, fixtures `c98d14b`) after a control showed the stored baseline had drifted, then made correct and robust (fixtures `6ffedc7`: the base is the root commit; medians of five interleaved runs per side; GPU-free tests). AC4 alone on the GPU passes with every fixture median level with or under its base's; a full N03 run with this version is still to be done. Open: the owner's acceptance of each fixture; one full N03 run on the GPU; N08 on its fixture (T-JQS-6).
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Author the seven novel tasks with acceptance criteria and evaluators written and hashed before any implementation exists, then produce owner-accepted frozen fixtures for chaining.

## Deliverables

- Completed briefs for N01 `l1-signal-aurora` and N04 `l5-probe-relay`: measurable geometry (radii from layout maths, height range, vertex ceiling, draw-call budget), material (SharedLook keys in both themes, emissive and blending limits, low-tier fallback), animation (period range, reduced motion, update cost), acceptance criteria. Presented to the owner first.
- N01-AC1…AC10 and N04's criteria in full; N02, N03, N05, N06, N07 criteria as in §6.3; held-out evaluators; hashes recorded before any implementation (JQS-ACC-04).
- `N_BASE` pinned; frozen fixture implementations for N01 (unregistered) and N01+N02 (registered), produced by a human or a non-benchmark session, owner-accepted.
- Each version bump sets `status: 'in review'`; no task sets `approved` (JQS-04); review-packet capture for look-changing tasks (JQS-05).

## Dependencies and blocking conditions

- 13 T-JQS-1 Task schema instances, protected-file manifests and fixture storage (`13-task-instances-and-protected-manifests.md`)
- 06 T-MET-4 Evaluator harness with scope, protected-file and asset-contract checks (`06-evaluator-harness.md`)
- Blocking condition: Owner approval of the completed N01 and N04 design briefs (JQS-09) before acceptance criteria are frozen; owner acceptance of each frozen fixture implementation (JQS-ACC-01).
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/jarvis/tasks/N0[1-7].json`, `TO/jarvis/briefs/` (briefs committed, hash recorded)
- the local fixtures branch (evaluators, frozen fixtures)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Approving any asset; automated tests passing never marks an asset approved.
- Modifying Jarvis source on any non-fixture branch.

## Acceptance tests

- Each evaluator fails at `N_BASE` and passes on the owner-accepted fixture.
- Brief and criteria hashes predate the first fixture commit (git timestamps and recorded hashes).
- The N01 fixture leaves approval fields untouched except `in review`.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first. Browser captures one at a time.

## Evidence destination

Brief and criteria hashes in the task files; fixture validity output under `TO/runs/jqs-validity-<date>/`.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. Fixture commits live only on the local fixtures branch.

## Definition of done

- Briefs approved by the owner.
- Seven N tasks valid with hashed criteria.
- Frozen fixtures owner-accepted.

## Upstream reuse implications

None: Jarvis-specific data under `TO/jarvis/`, which stays in roadmap. Only the generic mechanism it exercises can move upstream. The acceptance-first and frozen-fixture method is generic (moves into MET on extraction).

## Implementation notes (2026-12-12)

- **Briefs (JQS-09):** `TO/jarvis/briefs/l1-signal-aurora.md` and `l5-probe-relay.md` were derived from the prototype at `f02d079` with file:line citations. The owner approved both on 2026-12-12 and took every recommended open choice: the evaluator injects a temporary registry row for `check`, `build:asset` and `capture`, and the N01 band is hidden on the low tier. Their sha256 is in the N01, N04 and N08 task files.
- **N_BASE** is `f02d079` plus the two briefs at `.scratch/jarvis-network-panel-design/briefs/` (local branch `token-optimisation/n-base`), so the solver's clone holds the brief it is given.
- **Owner decisions on spec defects found while writing the evaluators (2026-12-12):**
  - **N07:** the unit test `legend count matches tools`, which spec §6.3 and phase-0 note C-10 name, does not exist at N_BASE or anywhere in history. The defect is seeded on `token-optimisation/base-N07`: `legendCounts()` skips retired tools for every key. Only the new test fails, and removing the fault passes it (checked). The evaluator holds a copy of the test to catch a weakened one.
  - **N02:** the scope as specified cannot pass, because `registry.test.ts` pins the registry length, `compose.test.ts` requires every 3D asset composed, and the spec's asset list must name the asset. Those three files are added to the scope.
  - **N05:** EffectsBudget has no draw-call field. The budget is the v1 baseline's per-tier calls (38 and 32), and a correct section fails the base's low tier (34 > 32). The criterion and prompt are restated.
  - **N06:** the premise is confirmed (low tier 34 against 32 at N_BASE). The budget comes from `baseline.json`, not EffectsBudget.
- **Fixtures (2026-12-12):** made by non-benchmark sessions (this one and three subagents), after the evaluator commit `7c0a1cc`, each a patch in `fixtures/solutions/` on the fixtures branch. N02's and N03's bases are the local branches `base-N02` (N_BASE + N01) and `base-N03` (+ N02). The owner should review:
  - **N01 and N04:** the review captures. N01's are committed under `captures/l1-signal-aurora/`. N04's capture is outside its scope, so the owner regenerates it with the prototype's capture command.
  - **N06:** it hides the L4.1 crystal-edge halo passes on the low tier only. L4.1 and L5.3 go to v8 `in review`, so the shipped page shows their stand-ins until the owner approves.
  - **N07:** the cause stated in its commit message, which a human grades.
- **Evaluator amendments after the first fixtures** (`cdd2a59`, listed rather than folded in, JQS-02):
  - N05: two missing `await`s, so no workspace could pass.
  - N04-AC11: the check took the wrong report row.
  - N04-AC9: the owner's 1 µs noise floor (2026-12-12). It is recorded in N04-AC9's criterion text, because the brief is pinned by hash inside N_BASE.
- **N02's scope widened again under the owner's N02 decision:** `src/look/materials.ts` and its test. Registering an asset must also add it to `ASSET_FAMILIES`, whose test pins the registry count.
- **Still to do:** the owner's acceptance of each fixture; N03's proof, which needs the GPU host for its performance criterion; N08 on its fixture (T-JQS-6).
- **Outside the ticket's N01–N07 scope:** N08's task file is regenerated because it shares N_BASE and the N01–N03 scopes and criteria. Its evaluator (fixtures `7c0a1cc`) only composes the N01, N02 and N03 evaluators. T-JQS-6 owns N08 and should review both.
- **Departures from spec-jarvis-suite.md, for an erratum (outside this ticket's scope):**
  - §6.3 says N05 "passes on base", but by the owner's decision it fails the base's low tier.
  - §6.3 calls N07 an "open defect", but it is seeded.
  - §6.3 says "N_BASE = the commit at which T-JQS-3 freezes the N fixtures", but N_BASE is pinned before the fixtures exist, as f02d079 plus the approved briefs. A frozen fixture is a separate commit on top of it, which should become N02's and N03's base.
- **N03-AC4 amended (owner's decision, fixtures `c98d14b`):** performance is now judged against the base measured in the same session, failing a run that is over its base by more than 5% or 0.3 ms. The reason: on the GPU, the base alone ran about 1 ms over the stored provisional baseline, and a 5% margin on a p95 of about 2 ms is a single 0.1 ms reporting step. Evidence is in `TO/runs/jqs-validity-2026-12-12/`, in the N03-on-the-GPU section.
