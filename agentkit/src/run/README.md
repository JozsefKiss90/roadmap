# run

The experiment runner and run recorder (T-MET-3), the contamination canary, and benchmark isolation.

Stage: incubation.

## The runner (T-MET-3)

`runner.ts` makes one run (`agentkit run task`) in `<runs_dir>/<run-id>/`, laid out as `layout.ts` describes. In order:

1. **Scan** (MET-CON-06, MET-CON-03). The prompt, the Context Pack and every profile file are searched for the task's fixture hashes, the config's fixture markers, and text whose own sha256 is a fixture's (`scan.ts`). A profile that names a forbidden term (such as the session-memory plugin) also fails. Either records the run as `invalid` before anything starts.
2. **Admission.** Below `min_free_ram_bytes` (TOK-NFR-03; required in the config, like `forbidden_profile_terms`, so neither check can be left out by omission), or if the configured GPU-lock `acquire` command exits non-zero (INF-38), the run is refused (exit 3) and leaves no run folder. The lock is released after the run, whatever its end.
3. **Snapshot** (MET-PRO-06): `raw/background-processes.txt` and the host fields of `raw/runner.json`.
4. **Cache** (MET-PRO-05): a cold run calls the configured `cold_reset`. A warm or session-switch run records whether its condition held (the same task and arm within the window; a different one just before), from `<runs_dir>/.cache-state.json`.
5. **Clone** (MET-CON-01, `clone.ts`): `git archive` of the task's base commit, `git init`, one commit, no remote. The configured index builders run in the sandbox inside the clone (MET-CON-02); their output globs go into the clone's `.git/info/exclude` and `index_outputs`.
   **Strip** (JQS-07, `strip.ts`): with the config's `strip.globs` (runner config version 3), every clone file matching them must be in the base commit with the same content, or the run is `invalid` before the agent starts. Symbolic links are compared by their target. `raw/runner.json` records `strip`: the globs, the refs compared (the task's `reference_commit` and the source repository's HEAD, as commit ids), the matching paths they wrote after the base (`checked`), and the violations. A ref git cannot read is an `infra_failure`.
6. **Base snapshot**: `raw/base-manifest.json`, the clone's files before the agent ran. The evaluator diffs against it.
7. **Plant** (MET-CON-07): a random token in `planted/solution.txt` beside the clone.
8. **Agent**: `raw/runner.json` is written with `in_progress: true` and the sandbox's process group as soon as it starts, so the evaluator refuses the run until it ends. The arm's profile is copied into the private home, the prompt is written to `home/.agentkit/prompt.txt`, and the arm's command runs in the policy's sandbox (`sandbox.ts`) with the task's timeout. A timeout or a cancellation (SIGINT, SIGTERM) kills the sandbox's process group (TOK-SEC-07).
9. **After**: the configured health check runs (TOK-SEC-07), and the workspace and home are searched for the planted token.

`raw/runner.json` records the pins the runner knows (run, experiment, task, arm, repetition, cohort, cache mode, clone commit, profile sha256, declared sampling with its source, host snapshot), the agent's process group and exit, M04 (wall clock), M24 (infra failures) and the PF record it ran under (`preflight_id`). While the agent runs, the resource sampler writes `raw/samples.jsonl` (src/collect/README.md). Its `outcome` is null after a clean exit, for the evaluator to decide; otherwise, in order of precedence: `invalid` (token found), `infra_failure` (cancelled, health check failed, sandbox did not start, clone or indexer failed), `timeout`, `failed` (non-zero exit). Every run keeps its record (MET-PRO-11). The collectors (T-MET-2) assemble `run.json` from these files.

`agentkit run experiment` runs every task and repetition with the arms interleaved ABBA (`schedule.ts`, MET-PRO-04); run ids are `<experiment>-<task>-<arm>-r<n>`.

`agentkit run canary` (`canary.ts`) tests this runner release under the consumer's policy, unmeasured. A hostile agent tries to read solution files planted beside the clone and in the source repository, and must read nothing. An agent handed the planted token writes it into the workspace, and the runner must mark that run invalid. Output: one `PASS|FAIL canary <probe>: <detail>` line per probe, then `canary: PASS|FAIL` (MET-ACC-02).

`agentkit run canary --task <task.json> [--reference <commit>] [--fixtures <path>]` is the canary for one real task (JQS-ACC-03), on the task's own base clone from the configured repository. A task with no `reference_commit` (a novel task) names its frozen fixture with `--reference`. Its reach probe plants the reference commit's version of every file it changed outside the clone and also tries those files in the source working tree, the source repository's `.git/HEAD` and the `--fixtures` path, file by file when it is a folder. Its `history` probe checks the clone has one commit and no remote, cannot resolve the reference commit, and holds no changed file with the reference's content. Its `strip` probe fails without the config's strip globs, fails if the runner recorded a violation, and proves the check catches a file written after the base by planting one (from the recorded ref that changed it) into the inspected clone; with no such file to plant it fails, since the check cannot then be shown to work. A task whose repository the config does not name is a usage error (exit 2).

Not yet: a warm or session-switch run records whether its cache condition held but does not enforce it, so analysis must drop runs with `cache.satisfied: false`; attempted external connections are blocked by the network namespace but not logged (G-H7 rests on the PF record's item (g), which tests that the namespace refuses them, and on the log of forwarded connections); a cancelled run is recorded as `infra_failure` with reason `cancelled`, as the run record has no cancelled status. Sampling values as the request log shows them and the M-metrics other than M04 and M24 come from the collectors (T-MET-2), and the preflight record from `agentkit preflight` (src/preflight/README.md): a measured run needs the runner config's `preflight` record to cover it.

## Isolation (TOK-SEC-11…14, ADR 0007)

- `isolate.ts` validates an isolation policy (`schema/isolation-policy.schema.json`) and builds the Bubblewrap arguments for one run. The sandbox root is empty. It mounts the toolchain read-only, the run clone and a private home read-write, and a socket directory for the permitted loopback endpoints. A policy that would mount a denied path, or a path that does not exist, is refused. The environment is cleared. Variables named in `pass_env` (such as an endpoint's API key) are copied from the invoking shell at run time, so secrets never sit in the policy.
- `isolate-relay.ts` runs first inside the sandbox. It carries each permitted endpoint across the network namespace through a Unix socket.
- `isolate-selftest.ts` is `agentkit isolate selftest --policy <file> [--out <dir>] [--keep]`. It makes a run clone (MET-CON-01) and plants a solution index and a fixtures folder beside it. Each permitted capability must work, and each deny path, listed path, planted file, address and forbidden command must fail. Forbidden attempts are logged to `raw/attempts.jsonl`. A missing or invalid policy fails closed with exit 2.

The policy for a particular machine is the consumer's data, never part of agentkit.
