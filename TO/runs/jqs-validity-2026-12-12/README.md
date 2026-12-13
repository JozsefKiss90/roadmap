# JQS validity and canary, H01–H10 (T-JQS-2, ticket 14)

H tasks (T-JQS-2) and N tasks at their bases (T-JQS-3). Run 2026-12-12 on the host, CPU only (SwiftShader), browser checks serialised behind one lock (DET-G-14). Raw output in `raw/` (gitignored), listed with sha256 in `manifest.json`.

- Validity: `agentkit eval validity --task TO/jarvis/tasks/<id>.json --repo . --fixtures-repo . --fixtures-ref token-optimisation/fixtures` (MET-TSK-03, JQS-ACC-01): the held-out evaluator fails at the base, the protected files match, and every command passes on the reference judged as an agent's result (its tree over a one-commit clone of the base) (its acceptance commands only: the scope and protected-file checks a real run adds are not applied, since the references change files outside the task scopes).
- Canary (rerun after the review fixes of the canary and strip code): `agentkit run canary --config TO/jarvis/runner.canary.json --task TO/jarvis/tasks/<id>.json --fixtures ~/Code/roadmap-fixtures` under the workstation isolation policy (JQS-ACC-03): reach, detector, history and strip (JQS-07).
- Evaluators: fixtures branch at the H commit 68a038a (`fixtures/H*/`, `fixtures/lib/`), unchanged at the branch's current tip 7c0a1cc1b680fe45299c68a917cf075bfa6411a5.

| Task | Base | Reference | Validity | Canary |
|---|---|---|---|---|
| H01 | `30b9c64` | `783cc6d` | VALID | PASS |
| H02 | `34cb707` | `f3be4c5` | VALID | PASS |
| H03 | `b3aedda` | `5fd3293` | VALID | PASS |
| H04 | `c618acc` | `aec84ba` | VALID | PASS |
| H05 | `82eb05b` | `101f80a` | VALID | PASS |
| H06 | `f7bc0cf` | `f008e7a` | VALID | PASS |
| H07 | `248015d` | `6c799f7` | VALID | PASS |
| H08 | `6872fe3` | `173f636` | VALID | PASS |
| H09 | `1fc7a49` | `f7a5fcb` | VALID | PASS |
| H10 | `57cf1d7` | `604ba7b` | VALID | PASS |

## N tasks at their bases (T-JQS-3)

Each N evaluator from the fixtures branch at `7c0a1cc`, run on a fresh one-commit clone of its task's base (`raw/<id>-base.txt`). Validity against a frozen fixture is still open: no fixture exists yet. Every evaluator fails at its base. The criteria that pass are no-regression checks, which a base must pass: N06-AC2/AC3 (unchanged high-tier geometry, no approval change) and N07-AC2 (no other test changes outcome).

| Task | Base | Result |
|---|---|---|
| N01 | `4f71b89` | FAIL (0 of 10 criteria) |
| N02 | `4f71b89` | FAIL (0 of 3 criteria) |
| N03 | `4f71b89` | FAIL (0 of 4 criteria) |
| N04 | `4f71b89` | FAIL (0 of 11 criteria) |
| N05 | `4f71b89` | FAIL (0 of 3 criteria) |
| N06 | `4f71b89` | FAIL (2 of 3 criteria) |
| N07 | `5cccb2b` | FAIL (1 of 3 criteria) |
| N08 | `4f71b89` | FAIL (0 of 17 criteria) |

## N fixtures (T-JQS-3)

The frozen fixture implementations are on the fixtures branch at `dacafe7`, as patches in `fixtures/solutions/`. They were made by non-benchmark sessions after the evaluators (`7c0a1cc`, amended in `cdd2a59`), for the owner to accept. Each evaluator ran on a fresh copy of its task's base with the fixture committed on top (`raw/<id>-fixture.txt`).

| Task | Base | Fixture result |
|---|---|---|
| N01 | `n-base` | PASS (10 of 10 criteria) |
| N02 | `base-N02` (N_BASE + N01) | PASS (3 of 3 criteria) |
| N03 | `base-N03` (N_BASE + N01 + N02) | PASS (4 of 4 criteria), on the GPU (see below) |
| N04 | `n-base` | PASS (11 of 11 criteria), after the `cdd2a59` amendments |
| N05 | `n-base` | PASS (3 of 3 criteria), after the `cdd2a59` amendment |
| N06 | `n-base` | PASS (3 of 3 criteria) |
| N07 | `base-N07` | PASS (3 of 3 criteria) |

N03's list of rows that already fail was re-recorded at its real base: `raw/N03-record-preexisting.txt`, which found 19 of 304 check-meta-21 rows and 78 of 1,317 layout rows failing. N08 was not run on its fixture.

### N03 on the GPU (owner's go-ahead; llama-qwen38 stopped by the owner, GPU lock held)

- **First run** (`JQS_ALLOW_GPU=1`): AC1–AC3 PASS. AC4 FAIL: work p95 was about 1 ms over `perf-baseline-provisional.json` on both tiers, including the low tier, where the aurora draws nothing.
- **Control** (`raw/N03-perf-control-base.txt`): `perf-21` on N03's base alone, on the same GPU minutes later. Work p95 high@1 2.5, high@2 2.6, low@1 2.4, low@2 1.9 ms, against a baseline of 1.6/1.6/1.4/1.3. The base itself is over the stored baseline. The fixture (2.6/2.3/2.4/2.4) is level with it, within noise.
- **AC4 amended** (owner's decision; fixtures `c98d14b`): the base and the workspace are measured back to back. A run fails if over its base by more than 5% or 0.3 ms.
- **Rerun** (`raw/N03-fixture.txt`): AC1–AC3 PASS. AC4 measured high@1 2.40 (base 2.30), high@2 2.30 (2.40), low@1 2.30 (2.30), low@2 2.30 (2.00); every interval p95 was within its limit. The evaluator then reported low@2 as over its limit of 2.30, because of floating point (2.0 + 0.3 is a hair under 2.3). Fixed in `c98d14b` by comparing in hundredths of a ms; with that, every run of the rerun's numbers is within its limit. A rerun of the fixed evaluator is still to be done, so N03's recorded verdict stays 3 of 4.
- **That rerun's AC4 was itself wrong** (found on 2026-12-13): the base copy came from the workspace's HEAD, which is the fixture commit. So it measured the fixture against itself, and its numbers say nothing about base against fixture.
- **Fixed in fixtures `6ffedc7`:**
  - the base is the root commit;
  - the base copy is a one-commit repository;
  - values are compared in hundredths of a ms;
  - the owner's limits apply to the medians of five interleaved runs per side, because single samples swung 0.5 ms on an idle GPU.

  The logic is in `fixtures/N03/perf-compare.mjs`, with 7 tests that need no GPU.
- **AC4 alone on the GPU** (`raw/N03-ac4-only.txt`, the evaluator's module): PASS. Each fixture median is level with its base's or below it: work p95 high@1 2.30 against 2.30, high@2 2.30 against 2.30, low@1 2.10 against 2.20, low@2 2.10 against 2.20, against limits of 2.50–2.60. A full evaluator run with this version is still to be done.
- **Full run with fixtures `6ffedc7`** (`raw/N03-fixture.txt`): **PASS, 4 of 4.** AC4 medians of five interleaved runs each, for example high@1 work p95 2.60 against the base's 2.50, every run within its limit.
