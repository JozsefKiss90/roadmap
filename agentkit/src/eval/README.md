# eval

The evaluator (T-MET-4): `agentkit eval` judges a run after its agent has exited (MET-PRO-09).

Stage: incubation.

- **Refusal.** It refuses (exit 3) while `raw/runner.json` says the run is in progress, or its agent's process group is alive.
- **Sandbox** (ADR 0007). Evaluator commands, checks and the review packet run code the agent may have written, so they run in the consumer's policy sandbox (`--policy`): the workspace read-write, a fresh home under `<run>/eval/home/`, the fixtures read-only, no endpoints, and only the policy's environment plus `AGENTKIT_*`. `--unsandboxed` runs them on the host, for tests and tasks with no agent code; `eval.json` records `sandboxed`. One of the two must be given.
- **Fixtures** (MET-CON-05). The held-out fixtures are archived from `--fixtures-repo` at `--fixtures-ref` into `<run>/eval/fixtures/`, outside the sandbox, and each file the task references must match its sha256, or nothing is judged (exit 2).
- **Held-out acceptance** (G-H1, M01, M02). Each of the task's evaluator commands runs in the workspace with `AGENTKIT_FIXTURES`, `AGENTKIT_WORKSPACE` and `AGENTKIT_BASE_COMMIT` set.
- **Scope and protected files** (G-H2, M05). The workspace is compared with the runner's snapshot `raw/base-manifest.json`, not with its own git, which the agent could rewrite. A changed path outside the allowed globs is a scope violation; a protected path whose sha256 differs, or a changed path matching a protected glob, is a protected violation. `.git/` is not counted; changes under the runner's index outputs are listed apart as `index_output_changes`, not judged.
- **Adapter checks**, `--check <name>=<command>`: `approval` (G-H2: an agent never sets approval), `asset-contract` (G-H3), `geometry` (G-H4), `prototype` (G-H5). Exit 0 passes. A gate with no check is `unavailable`, never a pass.
- **Human review** (MET-PRO-08). A task that needs it stays `visual_review: PENDING`; `--review-packet <command>` writes the packet into `$AGENTKIT_REVIEW_DIR`, kept in `<run>/review/`. Without it the evaluator prints a note and records `review_packet: null`.

`raw/eval.json` holds the outcome block, M01, M02 and M05 in the run record's formats, the G-H1…H5 inputs (`pass`, `fail` or `unavailable`, with a detail), the changed files, and each command's exit and log. A run that ended badly keeps the runner's status; the checks are still recorded. Otherwise any failing gate makes it `rejected`, and none makes it `accepted`. Exit 0 accepted, 1 not. `accepted` means the machine checks passed: with `visual_review: PENDING` the run counts as neither accepted nor failed until the owner's verdict (MET-PRO-08), and analysis must count it so. A gate left `unavailable` is not a pass; whether the experiment's `applicable_gates` allow that is decided in analysis (T-MET-5).

`agentkit eval validity` (MET-TSK-03) runs on the host, since the base and the reference are the task author's code. It clones the base commit: at least one acceptance command must fail there (the task schema does not say which command is expected to fail, so any failure counts) and every protected file must match its hash. With `--reference` (or a category-H task's `reference_commit`), every command must pass on the reference. It prints `PASS|FAIL <check>` lines and `validity: VALID|INVALID`.
