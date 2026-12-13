# JQS validity and canary, N08 (T-JQS-6, ticket 16)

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
