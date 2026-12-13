# agentkit

Generic mechanisms for agent workflows: the experiment runner and run recorder, collectors, preflight, the Context Pack compiler, the verification orchestrator, the structured-patch runner, the batch preparer and the requirement trace check.

**Stage: incubation** (TOK-UPS-01, ADR 0006). One consumer uses agentkit today. A component moves on only through the recorded stages: incubation → generic qualification (its own tests and fixtures pass with no consumer data) → cross-project qualification (a second consumer's GATE) → upstream promotion (all nine conditions of the ADR 0006 extraction gate, and an extraction ADR).

| Component | Directory | Stage |
|---|---|---|
| collect | `src/collect/` | incubation (ledger reader, sampler, OpenCode reader, run-record builder) |
| run | `src/run/` | incubation (runner, canary and isolation) |
| eval | `src/eval/` | incubation |
| preflight | `src/preflight/` | incubation (PF and runner admission) |
| context | `src/context/` | incubation (empty) |
| verify | `src/verify/` | incubation (empty) |
| patch | `src/patch/` | incubation (empty) |
| batch | `src/batch/` | incubation (empty) |
| trace | `src/trace/` | incubation |
| analyse | `src/analyse/` | incubation (statistics, gates, outcome, GATE.md) |
| evidence | `src/evidence/` | incubation |
| boundary lint | `src/boundary/` | incubation |
| schema validator and add-only check | `src/schema/` | incubation |

`schema/` holds the versioned interface schemas (TOK-ARC-02): run record, task, experiment, arm, runner config, isolation policy, results, thresholds, preflight record, collect config and gate checks. `schema/README.md` describes them, the `validate` and `schema-check` commands, and the add-only evolution rule.

## Rules

- **TypeScript on the repository's Node, nothing else.** Node runs the `.ts` files directly by stripping types, so the code uses only erasable syntax (no enums, no namespaces, no parameter properties). There is no build step and no runtime dependency. A new dependency needs a TOK-SEC-05 admission and the owner's approval first.
- **No standing process.** No daemon, scheduler or service (TOK-ARC-04). Every command runs and exits.
- **The boundary.** Nothing here imports the repository's working notes or any consumer's code, names an absolute home path, or holds a consumer- or workstation-specific constant (TOK-ARC-01, TOK-NFR-05). Consumer knowledge comes in as data, at run time.

## The runner and the evaluator

One run is one attempt at one task under one arm (MET-PRO-01). `agentkit run` makes it; `agentkit eval` judges it after the agent has exited. Details: `src/run/README.md` and `src/eval/README.md`.

```
agentkit run task --config <runner.json> --task <task.json> --arm <arm.json> [--run-id <id>] [--cache-mode cold|warm|session_switch] [--unmeasured] ...
agentkit run experiment --config <runner.json> --experiment <experiment.json> --tasks-dir <dir>
agentkit run canary --config <runner.json> [--keep]
agentkit eval --task <task.json> --run <run-dir> (--policy <policy.json> | --unsandboxed) [--fixtures-repo <repo> --fixtures-ref <ref>] [--gate-checks <file.json>] [--check <name>=<command>]... [--review-packet <command>]
agentkit eval validity --task <task.json> --repo <repo> [--reference <commit>] [--fixtures-repo <repo> --fixtures-ref <ref>]
```

Everything machine-specific is the consumer's data: the runner config (`schema/runner-config.schema.json`) names the isolation policy, the task repositories, the run folder, the GPU-lock, health-check and cache-reset commands, the index builders, the fixture markers and the forbidden profile terms. An arm manifest (`schema/arm.schema.json`) names the agent command, its profile directory and its pinned sampling values; an experiment's `control_manifest` and `treatment_manifest` are arm manifests.

The checks only a consumer can write (its asset contract, geometry and regression checks, and its review packet) are named once in a gate checks file (`schema/gate-checks.schema.json`) and given to `agentkit eval --gate-checks`. Each task declares which of those gates apply (`gates`, task schema version 3; MET-PRO-16): an applicable gate with no check ends a run `unavailable`, and only the task can make a gate `not_applicable`.

Exit status of `run task`: 0 the agent exited cleanly (evaluate next), 1 the run ended any other way (its status is in `raw/runner.json`), 2 unusable input, 3 refused before anything started (GPU lock held, RAM short, no covering PF record). `run canary` prints one `PASS|FAIL canary <probe>: <detail>` line per probe and `canary: PASS|FAIL`; exit 0 only if every probe passes.

## Collectors, evidence, preflight and the trace check

```
agentkit collect capture <run-dir> --config <collect-config.json>
agentkit collect rebuild <raw-dir> [--out <run.json>]
agentkit evidence manifest|verify|archive|retain|scan ...
agentkit preflight --profile <dir> --config <runner.json> [--out <dir>] [--id <pf-id>]
agentkit trace-check --defs <spec.md>... --trace <traceability.md> --prefix <P>... [--external <P>]... [--cite <file>...]
```

`collect` turns a finished run's raw folder into `run.json` (`src/collect/README.md`). `evidence` verifies, archives and retains run evidence and scans files before a commit (`src/evidence/README.md`). `preflight` writes the PF record a measured run needs (`src/preflight/README.md`): the runner refuses a measured run without a PASS record from the same boot with the same tool versions. `trace-check` checks every requirement is traced and every cited ID is defined (`src/trace/README.md`). `analyse` turns an experiment's run records into `results.json` and `GATE.md`, with the gates and outcome rules applied mechanically (`src/analyse/README.md`).

## The token-ledger reader

```
agentkit ledger path [--config <config.json>]
agentkit ledger read [--config <config.json>] [-- <ledger arguments>...]
```

The ledger belongs to the inference repository and is reached only through a configured path (TOK-ARC-03, TOK-ARC-05): `TOKEN_LEDGER`, else `ledger.command` in the config file (`${HOME}` at its start is expanded). `read` runs it with `--json`, checks every row against the format-1 contract (INF-10: `ledger_format`, `time`, `service`, `prompt_total`, `evaluated`, `reused`, `prefill_s`, `generated`, `decode_tps`, `decode_s`; `session`, `draft_n` and `draft_accepted` optional), and prints the rows with the commit of the repository the ledger lives in (INF-11). An unknown major `ledger_format`, a missing field or a ledger outside git fails closed (exit 1). The roadmap's `/ledger` command resolves its path the same way, from `TO/config.json`.

## The boundary lint

```
node agentkit/src/cli.ts lint-boundary <package-dir> [--root <dir>] [--forbid-path <path>]... [--forbid-term <word>]...
```

It checks every file in the package:

- **import**: an import, re-export, `import()` or `require()` whose specifier (relative, absolute or a `file:` URL, in any quotes, across line breaks) resolves into a forbidden path, which is relative to `--root` (default: the package's parent). Symbolic links are followed. The most specific forbidden path is named.
- **link**: a symbolic link in the package that leads into a forbidden path. Links are never descended into.
- **home**: an absolute home path on Linux, macOS or Windows, as a path or a `file:` URL, or the tilde-slash prefix, anywhere in any file.
- **term**: a forbidden word anywhere in any file, in any case.

Not covered: `#` subpath imports and tsconfig `paths` aliases (agentkit defines neither), and a template-literal specifier built from a variable. An import inside a comment counts as an import.

Exit status: 0 no violations, 1 violations (one line each, `file:line rule target: text`), 2 called wrongly.

The forbidden paths and words are the consumer's, so they are not written here: the repository's `package.json` passes them in.

## Tests

From the repository root:

```
npm run agentkit:test
```

This runs the boundary lint on `agentkit/` with the repository's forbidden paths and words, then the unit tests (`node --test`). Both need no network and nothing outside `agentkit/` and the root `package.json`.

The type check uses a TypeScript compiler and Node types from outside the package, since agentkit has no dependencies of its own:

```
framework-map/node_modules/.bin/tsc -p agentkit --typeRoots framework-map/node_modules/@types
```
