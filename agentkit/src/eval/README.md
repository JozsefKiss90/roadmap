# eval

The evaluator (T-MET-4): `agentkit eval` judges a run after its agent has exited (MET-PRO-09).

Stage: incubation.

- **Refusal.** It refuses (exit 3) while the agent's process group from `raw/runner.json` is alive.
- **Fixtures** (MET-CON-05). The held-out fixtures are archived from `--fixtures-repo` at `--fixtures-ref` into `<run>/eval/fixtures/`, outside the sandbox, and each file the task references must match its sha256, or nothing is judged (exit 2).
- **Held-out acceptance** (G-H1, M01, M02). Each of the task's evaluator commands runs in the workspace with `AGENTKIT_FIXTURES`, `AGENTKIT_WORKSPACE` and `AGENTKIT_BASE_COMMIT` set.
- **Scope and protected files** (G-H2, M05). The workspace is compared with the runner's snapshot `raw/base-manifest.json`, not with its own git, which the agent could rewrite. A changed path outside the allowed globs is a scope violation; a protected path whose sha256 differs, or a changed path matching a protected glob, is a protected violation. `.git/` and the runner's index outputs are not counted.
- **Adapter checks**, `--check <name>=<command>`: `approval` (G-H2: an agent never sets approval), `asset-contract` (G-H3), `geometry` (G-H4), `prototype` (G-H5). Exit 0 passes. A gate with no check is `unavailable`, never a pass.
- **Human review** (MET-PRO-08). A task that needs it stays `visual_review: PENDING`; `--review-packet <command>` writes the packet into `$AGENTKIT_REVIEW_DIR` (`<run>/review/`).

`raw/eval.json` holds the outcome block, M01, M02 and M05 in the run record's formats, the G-H1…H5 inputs (`pass`, `fail` or `unavailable`, with a detail), the changed files, and each command's exit and log. A run that ended badly keeps the runner's status; the checks are still recorded. Otherwise any failing gate makes it `rejected`, and none makes it `accepted`. Exit 0 accepted, 1 not.

The evaluator's commands run on the host, not in the sandbox: they are the task's own, and they need the fixtures the agent must not see.

`agentkit eval validity` (MET-TSK-03) clones the base commit: at least one acceptance command must fail there and every protected file must match its hash. With `--reference` (or a category-H task's `reference_commit`), every command must pass on the reference. It prints `PASS|FAIL <check>` lines and `validity: VALID|INVALID`.
