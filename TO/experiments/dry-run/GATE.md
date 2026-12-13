# dry-run: NOT A DECISION. Screening-suite dry run (T-TOK-DRY, ticket 19): the instrument works end to end before E0. One E0 run of each JQS-S task (H01, H08, N02, N07), not the 3 repetitions the schema's minimum forces this field to declare. E0 is put in the treatment position so the evaluator-fed gates aggregate real runs; the control `dry-none` is an empty placeholder with no runs, so every comparative gate is expected to fail or be unavailable.: PENDING

Cohort local · control `dry-none` · treatment `E0` · mechanisms under test: none · 4 runs · cache session_switch · thresholds sha256 `11f6ee4f0588f23e9bfde73627b5816468caa72ad63006712efb2072567d7794` (provisional) · last run ended 2026-12-13T15:55:52.574Z

**Verdict: PENDING.** only 0 run(s) in some arm and task; screening needs 3 (MET-STA-01)

## Criteria

| Gate | Verdict | Evidence |
|---|---|---|
| G-H1 | FAIL | accepted/attempted, control vs treatment: H01 0/0 vs 0/1; H08 0/0 vs 0/1; N02 0/0 vs 0/1; N07 0/0 vs 0/1; lower on H01, H08, N02, N07 |
| G-H2 | PASS | all 4 treatment run(s) pass |
| G-H3 | UNAVAILABLE | 4 of 4 treatment run(s) have no verdict: dry-run-H01-E0-r1 (no asset-contract check configured); dry-run-H08-E0-r1 (no asset-contract check configured); dry-run-N02-E0-r1 (no asset-contract check configured) |
| G-H4 | UNAVAILABLE | 4 of 4 treatment run(s) have no verdict: dry-run-H01-E0-r1 (no geometry check configured); dry-run-H08-E0-r1 (no geometry check configured); dry-run-N02-E0-r1 (no geometry check configured) |
| G-H5 | UNAVAILABLE | 4 of 4 treatment run(s) have no verdict: dry-run-H01-E0-r1 (no prototype check configured); dry-run-H08-E0-r1 (no prototype check configured); dry-run-N02-E0-r1 (no prototype check configured) |
| G-H7 | PASS | all 4 treatment run(s) pass |
| G-H6 | PASS | peak RAM in use 46088376320 bytes, ceiling 105141547008 (free RAM floor kept) |
| G-H8 | PASS | every run record is pinned and hashed; outcome agreement (M23): dry-none/H01 —; E0/H01 1; dry-none/H08 —; E0/H08 1; dry-none/N02 —; E0/N02 1; dry-none/N07 —; E0/N07 1 |
| G-H11 | UNAVAILABLE | 1 treatment run(s) await the owner's visual review |

## Correctness (exact counts, MET-STA-04)

| Task | dry-none | E0 |
|---|---|---|
| H01 | 0/0 | 0/1 |
| H08 | 0/0 | 0/1 |
| N02 | 0/0 | 0/1 |
| N07 | 0/0 | 0/1 |

## Primary metrics (MET-STA-02)

| Arm | Task | Metric | Values | Median | IQR | Min–max | Failures |
|---|---|---|---|---|---|---|---|
| dry-none | H01 | M01 |  | — | — | —–— | 0 |
| dry-none | H01 | M04 |  | — | — | —–— | 0 |
| dry-none | H01 | M06 |  | — | — | —–— | 0 |
| dry-none | H01 | M10 |  | — | — | —–— | 0 |
| dry-none | H08 | M01 |  | — | — | —–— | 0 |
| dry-none | H08 | M04 |  | — | — | —–— | 0 |
| dry-none | H08 | M06 |  | — | — | —–— | 0 |
| dry-none | H08 | M10 |  | — | — | —–— | 0 |
| dry-none | N02 | M01 |  | — | — | —–— | 0 |
| dry-none | N02 | M04 |  | — | — | —–— | 0 |
| dry-none | N02 | M06 |  | — | — | —–— | 0 |
| dry-none | N02 | M10 |  | — | — | —–— | 0 |
| dry-none | N07 | M01 |  | — | — | —–— | 0 |
| dry-none | N07 | M04 |  | — | — | —–— | 0 |
| dry-none | N07 | M06 |  | — | — | —–— | 0 |
| dry-none | N07 | M10 |  | — | — | —–— | 0 |
| E0 | H01 | M01 | 0 | 0 | 0 | 0–0 | 1 |
| E0 | H01 | M04 | 4054.579 | 4054.579 | 0 | 4054.579–4054.579 | 1 |
| E0 | H01 | M06 | 99027 | 99027 | 0 | 99027–99027 | 1 |
| E0 | H01 | M10 | 2000361 | 2000361 | 0 | 2000361–2000361 | 1 |
| E0 | H08 | M01 | 0 | 0 | 0 | 0–0 | 1 |
| E0 | H08 | M04 | 4056.808 | 4056.808 | 0 | 4056.808–4056.808 | 1 |
| E0 | H08 | M06 | 94924 | 94924 | 0 | 94924–94924 | 1 |
| E0 | H08 | M10 | 3664725 | 3664725 | 0 | 3664725–3664725 | 1 |
| E0 | N02 | M01 | 0 | 0 | 0 | 0–0 | 1 |
| E0 | N02 | M04 | 1807.923 | 1807.923 | 0 | 1807.923–1807.923 | 1 |
| E0 | N02 | M06 | 40290 | 40290 | 0 | 40290–40290 | 1 |
| E0 | N02 | M10 | 1999202 | 1999202 | 0 | 1999202–1999202 | 1 |
| E0 | N07 | M01 | 0 | 0 | 0 | 0–0 | 1 |
| E0 | N07 | M04 | 586.579 | 586.579 | 0 | 586.579–586.579 | 1 |
| E0 | N07 | M06 | 13855 | 13855 | 0 | 13855–13855 | 1 |
| E0 | N07 | M10 | 765758 | 765758 | 0 | 765758–765758 | 1 |

## Failures

- `dry-run-H01-E0-r1`: timeout: wall-clock timeout after 4050 s
- `dry-run-H08-E0-r1`: timeout: wall-clock timeout after 4050 s
- `dry-run-N02-E0-r1`: timeout: wall-clock timeout after 1800 s
- `dry-run-N07-E0-r1`: rejected: G-H1: 0 of 1 held-out acceptance command(s) pass

## Caveats

- The thresholds are provisional, not calibrated and frozen (MET-STA-06, MET-STA-07).
- G-H3 could not be shown: 4 of 4 treatment run(s) have no verdict: dry-run-H01-E0-r1 (no asset-contract check configured); dry-run-H08-E0-r1 (no asset-contract check configured); dry-run-N02-E0-r1 (no asset-contract check configured)
- G-H4 could not be shown: 4 of 4 treatment run(s) have no verdict: dry-run-H01-E0-r1 (no geometry check configured); dry-run-H08-E0-r1 (no geometry check configured); dry-run-N02-E0-r1 (no geometry check configured)
- G-H5 could not be shown: 4 of 4 treatment run(s) have no verdict: dry-run-H01-E0-r1 (no prototype check configured); dry-run-H08-E0-r1 (no prototype check configured); dry-run-N02-E0-r1 (no prototype check configured)
- G-H11 could not be shown: 1 treatment run(s) await the owner's visual review
- Performance effects are medians over tasks of each task's change, signed so that positive is better; intervals come from a paired bootstrap (2000 iterations, seed 20261212) that resamples runs within each task.
- Gates not applicable to this experiment are computed in results.json but not listed here.

## Files

- `results.json`: every run, every statistic and every gate verdict.
- `dry-run-H01-E0-r1/run.json` (sha256 `3ad4c781804e04672a12b6372f7509642aed6f74a04e41229de150325bc82eaa`)
- `dry-run-H08-E0-r1/run.json` (sha256 `07a2d860fb38dd4ffe740ec435cfac409cca36caf293a191055ff2363e97e86f`)
- `dry-run-N02-E0-r1/run.json` (sha256 `7db878a21d4e61fc61647278a45570a5afca7da1125fe402a23f137973edc1ee`)
- `dry-run-N07-E0-r1/run.json` (sha256 `39f3ce319b0acb2661e8ba1efc9e002535723ce3662abdac79dbddf79cf099be`)

---

## Dry-run assessment (written by hand after `agentkit analyse`; NOT A DECISION)

Everything above this line is the generator's output. Re-running `analyse` rewrites it and drops this section, so re-append it. This is ticket 19 (T-TOK-DRY), the W2 exit gate. It decides no mechanism. PENDING is the expected verdict: one run per task, and an empty placeholder control.

Pins: thresholds `TO/thresholds.json` sha256 `11f6ee4f…7794` (provisional) · roadmap `c3c88ea` · AI `b016f60` (token-ledger `--json`, AI ticket 11; the AI working tree had an unrelated tracked change, so the ledger reading records `dirty: true` in each `raw/capture.json`. `run.json` keeps only the commit hash, so the committed record does not show it) · OpenCode 2.4.5 · llama.cpp b13070 · model sha256 `1bce504d…c529` · serving profile `eb63e076…a46db` · profile E0 sha256 `42c5f792…262b5` · PF `pf-dry-2026-12-13-2` (PASS, boot `c137cda7-…`, policy `660f4679…3abf`) · cache `session_switch` · runner config `TO/experiments/dry-run.runner.json`

### Acceptance (ticket 19)

| Requirement | Result |
|---|---|
| A fresh PF in the same boot | **PASS.** `pf-dry-2026-12-13-2`: (a)–(g), selftest 34 of 34, runner canary PASS, boot `c137cda7-…`, the same boot as every run. The first attempt, `pf-dry-2026-12-13`, **failed closed**: `LLAMA_API_KEY` was not exported, and the selftest's `allow llama-completion` probe got HTTP 401. Kept as evidence. |
| MET-ACC-01: complete `run.json` with explicit `unavailable_reason`s | **PASS.** All 4 records validate (run-record v2), every pin is present (including `commits.inference`, now possible through the ledger's `--json`), and every null metric names its reason: M03, M11, M15, M18, M22, M23 and M27. `collect rebuild` from `raw/` gives byte-identical `run.json` for all 4 (MET-NFR-02). |
| MET-ACC-02: the canary fails closed | **PASS.** The runner canary: reach (planted solution unreachable) and detector (a leaked token marks the run invalid). |
| JQS-ACC-03: per-task canaries | **PASS** for H01, H08, N02 and N07 under the measured config: reach (115–240 locations, the fixtures worktree tried file by file), detector, history and strip. N02's reference is `base-N03` (its frozen fixture). N07's is `bf86d2b` (`base-N07` + `fixtures/solutions/N07.patch`), made for this canary and kept on the local branch `token-optimisation/ref-N07` (never pushed) so git gc cannot remove it. |
| JQS-ACC-01 | Holds from tickets 14–17 (task files validate; evaluators fail at base and pass on the reference or fixture). Not re-run here. |
| MET-ACC-03: ledger and DB reconciliation on a real run, within 2 % | **Works; within 2 % on 1 of 4.** N07: 0 % on both generated and input. H01, H08 and N02 are **FLAGGED** (generated 10.9 %, 14.6 %, 15.6 %; input 2.9 %, 1.7 %, 2.8 %). In each, exactly **one** ledger request has no OpenCode message: prompt 57,532 / 60,579 / 56,675 tokens, 10,832 / 13,809 / 6,280 generated. That one request accounts for the whole generated gap, and for the input gap within 36, 65 and 34 tokens. The three flagged runs are also the three that auto-compacted (1, 2 and 1 compaction messages) and the three that timed out. N07 did neither. So the missing request may relate to compaction or to the timeout kill: in H08 it is the run's last request, about 70 s before the kill, and H08 compacted twice but lacks only one request. The cause is **not established**. Ticket 20 should trace it, for example by having a run that compacts exit cleanly. The ledger stays authoritative (MET-RUN-03), so M06 and M10 are not affected. |
| Every record validates | **PASS:** 4 run records, 2 PF records, `results.json`, 7 manifests, the experiment and the placeholder arm. |

### Runs (E0, one each)

| Run | Outcome | M01 | M04 | M06 generated | M10 prompt | Requests | Compactions |
|---|---|---|---|---|---|---|---|
| `dry-run-H01-E0-r1` | timeout (4,050 s) | 0/1 | 4,055 s | 99,027 | 2,000,361 | 38 | 1 |
| `dry-run-H08-E0-r1` | timeout (4,050 s) | 0/1 | 4,057 s | 94,924 | 3,664,725 | 67 | 2 |
| `dry-run-N02-E0-r1` | timeout (1,800 s) | 0/1 | 1,808 s | 40,290 | 1,999,202 | 36 | 1 |
| `dry-run-N07-E0-r1` | rejected (agent exited cleanly) | 0/1 | 587 s | 13,855 | 765,758 | 30 | 0 |

The llama service was checked healthy at the start of the window, and after every run (the runner's `health` hook, then the driver's own check). The runs were back to back, so each run's "before" is the previous run's "after". The runner records no separate pre-run check. The GPU lock was held for each run and released. Peak RAM in use was at most 46.1 GB (G-H6). G-H2 and G-H7 pass on all four.

### Machine-time forecast for E0 (K-4)

E0 (ticket 20) is JQS-Q + N08 = 20 tasks × 5 repetitions. In the dry run, 3 of 4 E0 runs used their full timeout, and the post-run eval, capture and health took 15 s to 8 min (H08's evaluator). With every run at its timeout plus 2 min: **about 30 h per repetition, about 152 h (6.3 days) for E0.** This is the upper bound, and the dry run suggests it is close to the real figure. It is far over K-4's one-day trigger, so ticket 20 must trim the suite or the repetitions before it starts (the owner's call; not decided here). For scale: 3 repetitions is about 91 h, and JQS-S × 5 is about 17 h.

### Findings for E0 (not fixed here)

- **G-H3, G-H4 and G-H5 are UNAVAILABLE** because no adapter check (asset-contract, geometry, prototype) was passed to `agentkit eval` (`--check <name>=<command>`). Ticket 20 must configure them, or the hard gates stay unavailable.
- **Output cap:** the serving profile's `n_predict` 16,384 was hit once (H01). OpenCode injected "Your last response hit the output token limit" and compacted.
- **N07's evaluator log is cut** after AC1: the known `harness.mjs` `process.exit` issue (tasks README). The verdict is the exit code (non-zero); which of AC2/AC3 failed cannot be read from the log.
- **H01 awaits the owner's visual review** (G-H11 UNAVAILABLE). As a dry run, it needs none.

### Caveats

- **MET-PRO-06 was not fully held.** The owner's Firefox session and idle Playwright and DevTools MCP servers were running. Nothing was stopped that this session did not start. `raw/background-processes.txt` records them. This is not a measurement.
- **One repetition** each, not the 3 the experiment schema's minimum forces the definition to declare.
- **The runner config moved** after the runs, from `TO/experiments/dry-run/runner.json` to `TO/experiments/dry-run.runner.json`, with its paths rebased (relative to the new folder, and the home-directory paths made relative so the evidence scan admits the file), because the evidence allow-list admits only top-level experiment JSON. No record names the config's path or hashes its bytes: the PF admission binds the policy and profile sha256s, which are unchanged. The committed file is therefore not byte-for-byte the one that ran.
- The GPU lock is the stand-in `hooks/gpu-lock.sh` until INF-38 ships. llama-qwen38 was inactive before the window. It was started for it and stopped after.

### Files

- Experiment: `TO/experiments/dry-run.json`, placeholder control `TO/experiments/manifests/dry-none.json`, runner config `TO/experiments/dry-run.runner.json`.
- PF: `TO/runs/pf-dry-2026-12-13-2/` (manifest sha256 `8df84b1e…c497`); the failed attempt `TO/runs/pf-dry-2026-12-13/` (`57f148b3…079d`).
- Canaries: `TO/runs/dry-run-canary-2026-12-13/manifest.json` (`e559e305…9e72`), raw output gitignored.
- Runs: archive `~/evidence-archive/token-optimisation/screening/<run-id>/`, verified. Committed: `TO/runs/<run-id>/manifest.json` and `run.json`. Manifest sha256s:
  - `dry-run-H01-E0-r1`: `879a4bd7bf315cb440a0b3abac081d052921cf5238595f814c2199082a1f8db8`
  - `dry-run-H08-E0-r1`: `0a5519de4971287d8732352acc599e3f8d5a75d733c4102895cc05c5c5b79fc8`
  - `dry-run-N02-E0-r1`: `df16119b50f5266b106999f22fe8b161ed075bb4f2bd11f7fd5f15367662e353`
  - `dry-run-N07-E0-r1`: `0b38d33fc864491d2bcaa810f6e985546d882b195ec92834d3a075b48ee415fb`

Rollback: delete the dry-run records (`TO/runs/dry-run-*`, `TO/runs/pf-dry-*`, `TO/experiments/dry-run*`, `TO/experiments/manifests/dry-none.json`) and the archive folders.
