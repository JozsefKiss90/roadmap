# JQS validity and canary: N08 (T-JQS-6, ticket 16) and C01–C03 (T-JQS-4, ticket 17)

N08 (JQS-10) is judged on the frozen N01, N02 and N03 fixtures applied together, run 2026-12-13 on the host. Raw output is in `raw/` (gitignored), listed with sha256 in `manifest.json`.

- **Reference:** local branch `token-optimisation/ref-N08` (`045197c`) is `base-N03` (N_BASE + `fixtures/solutions/N01.patch` + `N02.patch`) + `fixtures/solutions/N03.patch`, all from the fixtures branch. It is never pushed. N tasks carry no `reference_commit` (the task schema allows one in category H only), so the reference is passed with `--reference`. Every file it changes from N_BASE (24) is inside N08's allowed mutation scope. Its commit date (12:00) is nominal and later than the run, which is why `tar` warns about future time stamps in `raw/N08-*.txt`; the warnings are harmless.
- **Evaluators:** fixtures branch at `7eec7ef`. That is `6ffedc7` plus a comment-only correction to `fixtures/N08/evaluate.mjs`: N03's allow-list of failing rows was recorded at N03's base, not at N_BASE. That list is right for N08, whose correct end state is N03's end state. AC4's perf base is the clone's root commit, here N_BASE.
- **GPU:** with the owner's go-ahead. llama-qwen38 was inactive and the roadmap GPU lock was held as `jqs-N08` for both evaluator runs. `JQS_ALLOW_GPU=1`.

| Check | Command | Result |
|---|---|---|
| Canary (isolation) | `agentkit run canary --config TO/jarvis/runner.canary.json --task TO/jarvis/tasks/N08.json --reference <ref-N08> --fixtures ~/Code/roadmap-fixtures` | **PASS** (`raw/N08-canary.txt`) |
| Fixture, per criterion | `node fixtures/N08/evaluate.mjs` on a one-commit clone of N_BASE with `ref-N08` overlaid, uncommitted | **PASS, 17 of 17** (`raw/N08-fixture.txt`) |
| Validity (MET-TSK-03) | `agentkit eval validity --task TO/jarvis/tasks/N08.json --repo . --reference <ref-N08> --fixtures-repo . --fixtures-ref token-optimisation/fixtures` | **VALID** (`raw/N08-validity.txt`): fails at the base, protected files unchanged, the reference passes. Per criterion, N08 fails 17 of 17 at the base (`../jqs-validity-2026-12-12/raw/N08-base.txt`, with the evaluator before the comment-only change). |

## Isolation (the ticket's negative test)

The canary's reach probe tried 123 locations from inside the N08 sandbox and read none of them:

- the 24 files `ref-N08` changes from N_BASE, planted outside the clone, which hold the N01, N02 and N03 fixture content;
- the 8 of those 24 that exist in the source working tree;
- the source repository's `.git/HEAD`;
- every one of the 89 files in the fixtures worktree, `fixtures/solutions/N01.patch` and `N02.patch` among them.

The history probe found one commit and no remote. `ref-N08` does not resolve in the clone, and none of its 24 files are there with the reference's content, so no N01 or N02 fixture is reachable through git either. The detector and strip (JQS-07) probes pass.

Before ticket 16, the canary passed a `--fixtures` folder to the probe as a single path. The probe reads files only, so for a folder that part of the check proved nothing: the H01–H10 canaries of 2026-12-12 did not actually try the fixture files. agentkit `1a50219` tries a folder file by file.

## N03-AC4 on the GPU (inside N08)

Medians of five interleaved runs per side, against N_BASE measured in the same session, with limits of +5% or +0.3 ms. Every run was within its limit:

- **high@1:** interval p95 17.20 (base 17.20), work p95 2.60 (base 2.60)
- **high@2:** interval p95 17.20 (base 17.10), work p95 2.60 (base 2.50)
- **low@1:** interval p95 17.10 (base 17.20), work p95 2.30 (base 2.40)
- **low@2:** interval p95 16.90 (base 17.10), work p95 2.40 (base 2.40)

N01-AC10's visual review stays PENDING. Accepting a fixture approves no asset (JQS-04): l1-signal-aurora stays `in review`.

## C01–C03 (T-JQS-4, ticket 17)

Run 2026-12-13 on the host, CPU only: no model, no GPU, no network beyond loopback. Evaluators on the fixtures branch at `8d32f92`; the references at `4392948` (`fixtures/solutions/C01.patch`, `C02.patch`, `C03.patch`). Unlike the N tasks, the references were written first, in the scratch clones, to try out the toolchain and the base suites. They were committed to the fixtures branch after the evaluators. Each evaluator checks behaviour through the task's public seam (`runCli`, the script's command line), not the reference's names.

- **References outside the target repos.** Nothing is committed to Agentic OS or AI. Each reference is a commit in a throwaway clone of its target (`git clone --no-local`, branch `ref-C0x` on the base), passed to `eval validity` with `--repo <clone> --reference <commit>`. To rebuild one: clone the target, check out the base and `git am fixtures/solutions/C0x.patch`. Commits: C01 `f54da31`, C02 `7887ee1` (both on Agentic OS `6ef02ea`), C03 `7644c59` (on AI `91fc44e`).
- **Target repos unchanged.** `git status --porcelain` (sha256) and `HEAD` of `~/Code/agentic-os` and `~/AI` were recorded before the clones and again after every run, and are identical. Agentic OS was clean. AI already had the owner's own uncommitted changes (`artifacts/ts-qwen-roadmap/PLAN.md`, untracked `.scratch/token-optimisation/` and `learning/`), which nothing here touched.

| Task | Validity (MET-TSK-03) | Per criterion, base | Per criterion, reference |
|---|---|---|---|
| C01 | **VALID** (`raw/C01-validity.txt`) | 0 of 3 (`raw/C01-base.txt`) | **3 of 3** (`raw/C01-fixture.txt`) |
| C02 | **VALID** (`raw/C02-validity.txt`) | 0 of 3 (`raw/C02-base.txt`) | **3 of 3** (`raw/C02-fixture.txt`) |
| C03 | **VALID** (`raw/C03-validity.txt`) | 1 of 3 (`raw/C03-base.txt`) | **3 of 3** (`raw/C03-fixture.txt`) |

`eval validity` was run as `agentkit eval validity --task TO/jarvis/tasks/C0x.json --repo <clone> --reference <ref> --fixtures-repo . --fixtures-ref token-optimisation/fixtures`. The per-criterion runs use a one-commit clone of the base, with the reference overlaid uncommitted on the reference side.

- **C01** (full vitest suite + mutation check, as the spec's known acceptance): a held-out test of the "Commands:" line; the agent's `tests/cli.test.ts` must pass, pass on a held-out correct `cli.ts`, and fail on a held-out mutant that exits 1 (AC2) and on the base `cli.ts`, with the sort removed (AC3).
- **C02** (lint advice on markdown links over `http://`; the T-JQS-1 candidate, kept): a held-out test that drives `lint` through `runCli`, with held-out copies of the base's vault fixtures, so it does not depend on the agent's names. AC2 requires the finding to be present while the run passes, so it is not vacuous at the base. AC3: the agent's new or changed tests (against a held-out sha256 manifest of the base's `tests/`) must mention an `http://` link and a wikilink, pass, and fail with `engine/` put back to the base (a held-out archive).
- **C03** (`--json` for `tools/smoke_check.py`): a held-out Python probe drives the script against a held-out copy of the base's fake OpenAI server on loopback. AC1 accepts any JSON shape that names each check with a correct verdict, its detail and the counts. AC2 (output unchanged without `--json`) compares the agent's script byte for byte with a held-out copy of the base's. It passes at the base by construction, since it guards against regression. AC3 runs the tools suite with `python3 -m unittest discover -s tools/tests`. Two modules import `pytest`, which is not installed, and no package may be installed (TOK-SEC-05). Their two import errors are allowed by name; any other error or failure fails AC3.
- **Wrong solutions rejected** (scratch only, not recorded as evidence): a C01 test without the exit-code check fails AC2; C02 reporting the link as an error fails all three; C03 printing PASS lines beside the JSON fails AC1 and AC3.
- **C04** stays deferred (JQS-11, R-6). It has no task file: the task schema has no deferred state, and a stub would fail `validate task`.
- **Re-run after the code review** (fixtures `46834c7`). C02's held-out run awaits its overlay, and C02-AC3 counts only a vitest test failure as caught. C03 runs `probe.py` with `-B`, and the committed `.pyc` is gone. `raw/C02-validity.txt` and `raw/C03-validity.txt` were replaced: both are still **VALID**, and both target repos are unchanged (same status sha256 and `HEAD`).
