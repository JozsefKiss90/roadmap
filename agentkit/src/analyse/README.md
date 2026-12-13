# analyse

An experiment's run records → `results.json` and `GATE.md` (T-MET-5: MET-STA, MET-GAT, MET-OUT, MET-COH-01, TOK-ACC-04, TOK-GOV-02/03).

Stage: incubation.

```
agentkit analyse <experiment.json> --runs <dir> --thresholds <thresholds.json> [--pf <dir>] [--prior <dir>] [--tasks-dir <dir>]
                 [--out <dir>] [--attest G-H9=<evidence>] [--attest G-H10=<evidence>] [--defer <condition>]
```

`load.ts` reads the files, `analyse.ts` judges (pure: no file access), `stats.ts` holds the statistics, `thresholds.ts` the thresholds contract (`schema/thresholds.schema.json`).

## What it reads

- The experiment definition, and the two arm manifests it names. Each manifest must list its `mechanisms` (arm schema version 2). The mechanisms under test are those the treatment lists and the control does not.
- Every `<runs>/<run-id>/run.json` whose pins name the experiment, with `raw/eval.json` (the evaluator's per-run gate inputs) and `raw/runner.json` (the boot id).
- The PF record each run names, at `<pf>/<pf-id>/pf.json`.
- Earlier outcomes: every `<prior>/<experiment>/results.json` (default: the folder above `--out`).
- With `--tasks-dir`, each task's `task_class` and `human_review`.

## Refusals (exit 3, nothing written)

- Runs of more than one cohort, or of a cohort other than the experiment's (MET-COH-01).
- A run without a PF record, under a PF record that did not pass or was not found, or from a different boot than its PF record (TOK-ACC-04). The runner records `boot_id` in `raw/runner.json` for this check.
- An arm manifest that does not list its mechanisms: controls are named manifests, never "the previous run" (TOK-GOV-02).
- A manifest that includes a mechanism whose latest outcome is REJECT, DEFER or INCONCLUSIVE, unless this experiment tests it (TOK-GOV-03). Outcomes are ordered by `decided_at`, the end of each experiment's last run.
- An invalid experiment, manifest, run record or thresholds file, or an unknown gate in `applicable_gates`.

## Statistics

- Per arm, task and metric (M01–M27): raw values, median, IQR, min/max and the count of runs not accepted (MET-STA-02). Compound values become one number: `a/b` counts as a ratio (M01), booleans as 1/0, and the first part of the others (M14 input, M17 calls, M20 RAM, M21 decode t/s). M23 is the share of a cell's runs with its most common status.
- The decode rate (M21) is also reported per context-depth bucket by peak context (M19): 0–16K, 16–48K, 48–96K, > 96K (MET-STA-05).
- Correctness is the exact accepted/attempted count per arm and task (MET-STA-04, G-H1).

## Gates

Every gate is computed. Those not in the experiment's `applicable_gates` are written as `n/a`, with the computed verdict in their evidence. `UNAVAILABLE` means the gate applies but its evidence is missing.

| Gate | From |
|---|---|
| G-H1 | exact counts: on every task the treatment's acceptance rate is at least the control's |
| G-H2–H5, G-H7 | the evaluator's verdicts in each treatment run's `raw/eval.json`; any fail fails |
| G-H6 | peak RAM in use (M20) of every run at most `hard.max_peak_ram_bytes` |
| G-H8 | every run record hashed; outcome agreement (M23) reported |
| G-H9, G-H10 | `--attest`: rollback exercised, tool compatibility shown |
| G-H11 | owner visual review of the treatment runs that need one: any rejected fails, any pending is UNAVAILABLE |
| G-P1–P6, G-C2 | per task, a failure-aware statistic per arm (cost of all runs ÷ accepted runs, accepted per hour, or the M15 share), the per-task effect signed so positive is better (relative; absolute points for G-P6), and the median over tasks. PASS needs the median at the threshold, the paired bootstrap 90% interval above zero (MET-STA-03) and the gate's side condition (G-P2, G-P6: wall-clock not more than 5% worse; G-P3: lower M19 or higher M09) |
| G-C1 | the treatment's median decode rate against the control's in each depth bucket both reached; the worst slowdown must stay under the limit |
| G-C3 | UNAVAILABLE: primary step latency is not a run-record metric |

The bootstrap resamples runs, with replacement, within each arm and task (the task pairs the arms). It is seeded from the thresholds file, so results are reproducible.

## Outcome (MET-OUT), in this order

1. `--defer` given: **DEFER**, with the retest condition.
2. Fewer than `screening_min_runs` in any arm and task: **PENDING**.
3. An applicable hard gate fails in at least `reject_min_failing_runs` treatment runs (G-H1 and G-H8 always count as reproducible): **REJECT**. Failing in fewer runs: **PENDING** until a rerun settles it.
4. No applicable performance gate passes: with `--tasks-dir`, a gate that passes on one task class alone gives **CONDITIONAL** with that scope, which needs every hard gate shown and `promotion_min_runs`, or it is **PENDING**. Otherwise every measured effect worse means **REJECT** ("costs rise"). Anything else is **INCONCLUSIVE** at `promotion_min_runs`, and **PENDING** below it.
5. An applicable hard gate is UNAVAILABLE (rollback not attested, review pending): **PENDING**.
6. Fewer than `promotion_min_runs` in any arm and task: **PENDING** (screening level).
7. Otherwise: **KEEP**.

INCONCLUSIVE is final and bars the mechanism from later manifests (TOK-GOV-03). MET-OUT-05 allows it only after promotion-level repetitions, so every earlier state is PENDING, which bars nothing: more runs may settle it.

Not checked yet:
- MET-OUT-01's "on the qualification suite": the experiment schema has no field naming the suite.
- G-H6's 96 GiB RSS-plus-caps limit and VRAM reserve: only peak RAM against MemTotal − 25 GiB is checked.
- MET-STA-05 depth buckets beyond M21.

## Output

`<out>/results.json` (results schema version 3) and `<out>/GATE.md`, or `GATE-cloud.md` for the cloud cohort (MET-COH-02). The GATE file follows the AI GATE layout: a title with the verdict, a line of pins (cohort, arms, mechanisms, thresholds sha256), the verdict paragraph, the criteria table, exact counts, primary-metric statistics, every failed run, caveats and files. A negative result gets the same sections as a positive one (MET-OUT-06).

## Revision 1

- **Baselines (MET-PRO-15).** A definition with `control_manifest: null` is analysed as one arm: its distribution, exact acceptance counts, hard gates and agreement, with no performance gate, no comparative statistic and no `outcome`. The GATE file is headed `BASELINE, NOT A DECISION`. G-H1, G-H9 and G-H10 are `n/a` with the reason.
- **Agreement (MET-STA-09).** M23 is reported only from three or more runs of one arm and task. With fewer it is "not assessed", and G-H8 is UNAVAILABLE.
- **Gate applicability (MET-PRO-16).** A hard gate the definition's `gate_applicability` declares not applicable to a task, with its justification, is not judged on that task's runs, and neither is a run whose evaluation says `not_applicable`. An applicable gate with no verdict stays UNAVAILABLE. An exemption never hides a failure on another task.
- **Machine time (MET-PRO-18).** `times` and the GATE table give agent execution (M04), GPU reservation, the experimental window and operator time apart, each from its own source: the run records, `raw/gpu-lock.jsonl` through the record, the scheduler's `window.jsonl`, and M22. A time no source recorded is "not recorded". `agent_cap_seconds` is shown as a cap on agent execution time only.
- **Stops (MET-PRO-14).** `stops` and `not_executed` come from the scheduler's `stops.jsonl` (`<runs>/_experiment-<id>/`). Every declared run with no record is listed with the rule that stopped it, or "no stop recorded". None is imputed.
- **Cache and context (MET-STA-08, MET-OUT-07).** When the definition sets `changes_context`, `cache_context` gives per arm the medians of logical input, uncached input, cache-hit ratio, cache breaks, tokens evaluated again, prompt-evaluation time, peak context, and compaction count and time. When the thresholds file has `cache_damage` (version 2), a treatment whose hit ratio is lower or whose prompt-evaluation time is higher by at least those values is REJECT, unless G-P1, G-P4 or G-P6 passes. Without those values the rule is not judged and the GATE says so.

## Not done here

- Calibrating thresholds (T-MET-7): `TO/thresholds.json` stays `provisional` until then, and every GATE file says so.
- The runner does not yet refuse a manifest with a rejected mechanism before running (TOK-GOV-03's runner half); analysis refuses it afterwards.
