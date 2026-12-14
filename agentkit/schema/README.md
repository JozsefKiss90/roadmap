# schema

Versioned JSON Schema 2020-12 files for the interfaces other tickets and repositories write or read (TOK-ARC-02).

| Schema | Contract | Requirements |
|---|---|---|
| `run-record.schema.json` | one `run.json` per run: pins, M01–M29 measurements, outcome, evidence pointer, request lifecycle, accounting and provenance | MET-RUN-01…12, MET-PRO-13, TOK-NFR-01 |
| `task.schema.json` | a benchmark task definition, with `reference_commit` for category H only | MET-TSK-01…04 |
| `experiment.schema.json` | an experiment definition, committed before its first run: arms (one for a baseline), tasks, repetitions, the two limits of the budget, stopping rules, gate applicability and supervision | MET-PRO-03, MET-PRO-05, MET-PRO-14…18 |
| `manifest.schema.json` | the file list of an evidence folder: relative path, size, sha256 | MET-RUN-05, TOK-EVD |
| `results.schema.json` | an experiment's runs, per-arm statistics, gate verdicts, outcome (none for a baseline), the four times, stops and runs not executed | MET-STA-02, MET-GAT, MET-OUT, MET-PRO-14, MET-PRO-18 |
| `isolation-policy.schema.json` | the sandbox policy of `agentkit isolate` (src/run/README.md) | TOK-SEC-11…14 |
| `runner-config.schema.json` | a consumer's machine settings for `agentkit run` (src/run/README.md) | T-MET-3, INF-38, TOK-SEC-07, TOK-NFR-03 |
| `arm.schema.json` | one arm of an experiment: agent command, profile, pinned sampling (an experiment's `control_manifest` / `treatment_manifest`) | MET-PRO-02, MET-PRO-07 |
| `pf.schema.json` | one `pf.json` per security and isolation preflight: items (a)–(g), non-inheritance, probes, selftest, canary, boot id and tool versions (src/preflight/README.md) | TOK-SEC-01, TOK-SEC-10, TOK-SEC-13, MET-PRO-10 |
| `collect-config.schema.json` | a consumer's settings for `agentkit collect capture`: ledger, OpenCode store, serving, sampling log, tokenizer, rates (src/collect/README.md) | T-MET-2, MET-RUN-06 |
| `gate-checks.schema.json` | a consumer's check commands for `agentkit eval --gate-checks`: one per check name (`approval`, `asset-contract`, `geometry`, `prototype`) and the review-packet command (src/eval/README.md) | MET-PRO-09, MET-PRO-16 |
| `thresholds.schema.json` | the gate thresholds `agentkit analyse` judges against: statistics, hard, performance and contention gates; provisional or frozen (src/analyse/README.md) | MET-GAT, MET-STA-06, MET-STA-07 |

Versions: the run record is at version 3 (version 2 adds `reconciliation`, the ledger-against-OpenCode token check; version 3 adds M28, M29, `requests`, `accounting`, `time_decomposition`, `prefix_stability`, `tool_failures`, `verification`, `sampling_evidence`, `provenance` and `rates_by_depth`, and makes the reconciliation's `difference` the unexplained residual), the runner config at version 6 (version 2 adds `sampler` and `preflight`, version 3 `strip`, version 4 `provenance`, `collect_config`, `lockfiles`, `verification_patterns` and `request_markers`, version 5 `watchdog` and `post_run`, version 6 `gate_checks`), the experiment definition at version 2 (baselines, `machine_time_budget`, `stopping_rules`, `gate_applicability`, `supervision`, `changes_context`; the add-only rule keeps these optional in the schema, and `run experiment` and `analyse` refuse a version 2 definition without a budget and its rules), the results at version 3 (version 2 adds `control`, `treatment`, `mechanisms`, `decided_at` and the `UNAVAILABLE` verdict; version 3 `mode`, `times`, `stops`, `not_executed` and `cache_context`, and no longer requires `outcome`), the thresholds at version 2 (`cache_damage`), the arm manifest at version 2 (adds `mechanisms`), the collect config at version 2 (adds `sampling_defaults` and `primary_endpoint`) the gate checks at version 2 (`generated_outputs`: protected build outputs a rebuild reproduces byte for byte are permitted regeneration, not a G-H2 violation) and the task at version 3 (version 2 adds complexity `XL`, version 3 `gates`, the applicability of the per-task hard gates G-H3, G-H4, G-H5 and G-H11). Each earlier version's file is in `history/` (`<name>.v<N>.schema.json`).

Every document carries `schema_version`, and each schema lists the versions it accepts in `properties.schema_version.enum`.

A measurement that could not be observed is `{ "value": null, "unit": …, "source": …, "unavailable_reason": … }`. A non-null value may not carry a reason, so an estimate cannot pass as a measurement.

The run record names its three repository commits generically: `programme` (the repository that owns the experiment), `inference` (the one that owns the model server) and `task` (the one the task runs in).

## Checking

```
node agentkit/src/cli.ts validate <schema-name-or-file> <document.json>...
```

The validator (`src/schema/validate.ts`) supports the subset of 2020-12 keywords these schemas use. A schema using any other keyword is refused rather than half-applied.

`fixtures/<schema>/valid/` holds documents that must validate. `fixtures/<schema>/invalid/` holds documents that must fail, and `expected.json` there names the instance path each must fail at. The tests check both.

## Evolution: add-only

A schema changes only by adding. A new version may add optional fields and widen what a field accepts. It must add its number to `schema_version`'s `enum`. It may not:

- remove a field (from `properties`, `patternProperties` or `$defs`),
- make a field required that was optional,
- drop an enum value, a type or an earlier `schema_version`,
- change a `const`.

Any of those would make a record written under the old version invalid. A change that needs one is a new schema with a new name.

Before changing a schema, copy the current file to `history/<name>.v<N>.schema.json`, where N is its current highest version. The tests run the add-only check from every file in `history/` to the current schema. By hand:

```
node agentkit/src/cli.ts schema-check <old.schema.json> <new.schema.json>
```
