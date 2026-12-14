# 56: Independent evaluator gate coverage: G-H3, G-H4, G-H5 and the review procedure

Ticket: T-JQS-8
Type: implementation
Status: done (screening scope; 2026-12-14 programme reset)
Blocked by: 53
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: spec-jarvis-suite.md JQS-13; spec-methodology.md MET-PRO-16, §6.6 (G-H3, G-H4, G-H5, G-H11)
Requirements: JQS-13, MET-PRO-16, MET-PRO-09, JQS-05, JQS-ACC-01, MET-TSK-03
Authorisation: authorised by the owner's review of 2026-12-13, CPU only (`sequence-revision-1.md` §9). No model run, no GPU use
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: the dry run reported G-H3, G-H4 and G-H5 as UNAVAILABLE on every run, because the evaluator had no check for them. The owner's review makes an applicable but unavailable hard gate a blocker of E0-S.

## Objective

Give the independent, post-run evaluator its own asset-contract, geometry-fingerprint and existing-prototype regression checks, fix each gate's applicability per task before any run, and qualify the checks on known passing and failing fixtures. No task acceptance requirement changes.

## Deliverables

- **Held-out gate checks** on the fixtures branch (`fixtures/gates/`): G-H3 asset contract; G-H4 geometry fingerprint against base-pinned data, with the task's declared targets excluded; G-H5 regression of the existing prototype over the areas the task does not touch. Each prints one line per finding and a verdict line, and exits 0 only on a pass (fail closed).
- **Independence.** The checks run code and data pinned at the task's base, held on the fixtures branch and bound read-only. They never run the workspace's own check scripts, which the agent may have edited. They are not Profile G's agent-facing verification (DET-G, tickets 27 and 28) and share no state with it. They run unchanged for CFG-E0 and for every treatment arm.
- **Applicability (MET-PRO-16).** Task schema, add-only: `gates` maps each of G-H3, G-H4, G-H5 and G-H11 to `applicable` or `not_applicable` with a justification. `build.mjs` writes it for every task. `agentkit eval` reads it: an applicable gate with no check configured is UNAVAILABLE; a `not_applicable` gate is reported as NOT_APPLICABLE with the task's justification; nothing else can produce NOT_APPLICABLE.
- **Runner wiring.** The measured runner config names the gate checks, so `agentkit eval` runs them after every run without a hand-typed `--check`. A preflight item refuses to start an experiment when an applicable hard gate of one of its tasks has no check.
- **Qualification on fixtures.** For each of H01, H08, N02 and N07: every applicable gate passes at the base and at the reference (or the accepted fixture implementation), and fails on a seeded failing fixture made for that gate (a broken asset contract, a fingerprint change outside the targets, a regression in an untouched area). The remaining 17 tasks get the same before E0 (ticket 20).
- **Human visual review (G-H11, JQS-05).** For each screening task that needs it (H01): the review-packet command, exercised at the reference, and the written procedure by which the owner records the verdict. Agents never set approval.
- A before-and-after table: the acceptance verdict of every task at base and at reference is unchanged by this ticket.

## Dependencies and blocking conditions

- 53 T-JQS-7 Evaluator log completeness (`53-evaluator-log-completeness.md`): both change the fixtures branch and the fixture references, so they are pinned once, together.

## Allowed mutation scope

- The local-only branch `token-optimisation/fixtures` (never pushed): `fixtures/gates/**`
- `TO/jarvis/tasks/build.mjs`, `TO/jarvis/tasks/*.json` (`gates`, `evaluator.fixture_refs`), `TO/jarvis/tasks/README.md`
- `agentkit/src/eval/**`, `agentkit/src/run/**` (config wiring), `agentkit/src/analyse/**` (NOT_APPLICABLE in the gate table), `agentkit/schema/**`, `agentkit/test/**`
- No file under `TO/profiles/E0/home/`: the profile hash, and with it CFG-E0, stays as it is.
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any acceptance criterion, assertion, threshold, envelope or task prompt.
- Profile G's orchestrator or check catalogue (tickets 27 and 28).
- Setting any approval, or deciding a visual review.
- Marking a gate NOT_APPLICABLE after a run to avoid a failure.

## Acceptance tests

- Every screening task has, for each of G-H3, G-H4, G-H5 and G-H11, either a verdict at base and at reference or a NOT_APPLICABLE fixed in its task file with a justification.
- Each applicable gate fails on its seeded failing fixture and passes on the reference.
- A workspace whose own check scripts were replaced by ones that always pass still fails the gate on the seeded defect.
- An experiment whose task has an applicable gate with no check is refused by the preflight item.
- The acceptance verdict of every task is unchanged at base and at reference (JQS-ACC-01).
- Every task file validates, and `npm run agentkit:test` passes.

## Benchmark requirements

None (validity runs only, with no model).

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first. Browser checks run one at a time.

## Evidence destination

The qualification table in this ticket's `## Comments`; a validity record under `TO/runs/jqs-validity-<date>/`. The task files carry the gate declarations and the new fixture hashes.

## Rollback

`git revert` on the feature branch and on the fixtures branch. The task files return to their previous fixture references.

## Definition of done

- JQS-13 and MET-PRO-16 hold for H01, H08, N02 and N07.
- The other 17 tasks are listed with their state, as a condition of ticket 20.

## Upstream reuse implications

The applicability field, the UNAVAILABLE and NOT_APPLICABLE rules and the preflight item are generic and leave with agentkit. The Jarvis checks stay in roadmap.

- 2026-12-14, programme reset (owner): closed at the screening scope. The checks are implemented for G-H3, G-H4 and G-H5 on H01, H08, N02 and N07, applicability is enforced, and the runner refuses an unchecked applicable gate (`df04b1f`). Qualification: G-H3 and G-H4 on all four tasks; G-H5 on N07 (seeded: FAIL, seed found; reference: PASS 1612.9 s; base: PASS 1641.1 s), with its catalogue pinned (`3752519`, merged). Correction (same day): the chain had not stopped at 00:08; it kept running. H08 was recorded (exit 0, 00:29:49; 1,792 rows over 23 runs, 1,282 s of checks) and its seeded G-H5 qualification ran (FAIL, seed found, 00:29:53). The owner then stopped the chain at about 00:30 during H08's reference qualification, which is incomplete and discarded. The evaluator subagent restarted it once as chain2.sh (it took the stop for a harness timeout); that was stopped too. Before stopping, the subagent committed H08's base check catalogue as 44be38a on the fixtures branch (`fixtures/gates/data/H08.json` only; its message also claims the retry reporting, which is not in it but in f4c1e16). Kept, not pinned: `build.mjs --check` reports H08.json as differing until someone re-pins it. N07's G-H5 reference PASS was measured against the version 1 reference patch (fixtures 5e751a1); no gate has been rerun against version 2. Raw record: `TO/runs/jqs-validity-2026-12-13-gates/raw/` (gitignored, kept on disk).
- **Deferred:** G-H5 reference and base qualification on H08, and all of it on H01 and N02 (CPU only, about 80 min a task; standalone: `TO/jarvis/g-h5-chain.sh H08 H01 N02`; not to be restarted during the practical sprint), gates and the review packet inside the policy sandbox, and the other 17 tasks. None of these blocks practical feasibility probes, which do not produce formal KEEP results.
- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): owner decision on G-H2: an authorised build may regenerate protected build outputs. Gate checks version 2 adds `generated_outputs`. A changed file under a protected glob that also matches `.scratch/jarvis-network-panel-design/prototype/dist/*.html` passes G-H2 only if the sandboxed rebuild (`fixtures/gates/rebuild-dist.mjs`, fixtures `c50f842`) writes it again byte for byte from the candidate's source. Files pinned by sha256, deletions and out-of-scope source edits are never excused, and `dist/` is not excluded. H01 (`jlcp1-H01-r1`) was re-evaluated without a model run. Original verdict: rejected, G-H2 and G-H7 (kept as `raw/eval.json`). Amended practical verdict: accepted, with all 6 pages reproduced and G-H5 and G-H11 unavailable (`raw/eval.amended-practical.json`). G-H5 and the review packet remain unavailable in practical runs, and the formal G-H5 qualification stays deferred.
