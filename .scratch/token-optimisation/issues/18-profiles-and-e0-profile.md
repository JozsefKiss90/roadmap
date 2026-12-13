# 18: Profile mechanism and the E0 profile; answer the OCO-06 questions

Ticket: T-OCO-1
Type: implementation
Status: done
Blocked by: 05, 10
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-opencode.md §6.1 (OCO-01, 03–06), §7
Requirements: OCO-01, OCO-03…06, OCO-NFR-01, OCO-NFR-02
Authorisation: authorised by the owner (`/implement` of tickets 17-18, 2026-12-13)
Result: E0 built (`TO/profiles/E0/`, mechanism `TO/profiles/profile.mjs`). PF `pf-E0-2026-12-13` PASS. Fixed prefix M26 = 3,623 tokens, r1 = r2. OCO-06 and OCO-Q1 answered in `TO/profiles/E0/README.md`. Gate: `TO/experiments/E0-profile/GATE.md`. The owner reviewed and accepted the ticket on 2026-12-13, after the review fixes (`5004ebc`).
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Build `TO/profiles/E0/` reproducing the ticket-07 qualified configuration with no cloud component, and the per-arm profile mechanism every experiment uses.

## Deliverables

- `TO/profiles/E0/` with `manifest.json` (OCO-03), the `local-qwen38` provider only, pinned versions; the per-arm install prefix convention (OCO-04).
- Fixed-prefix measurement in a fresh session (OCO-05, M26).
- Answers to the OCO-06 questions and OCO-Q1 in the profile README, from the ticket-07 records.
- PF passes with the E0 profile active (OCO-NFR-02).

## Dependencies and blocking conditions

- 05 T-MET-3 Experiment runner: archive clone, isolation, profiles, interleaving, canary (`05-experiment-runner.md`)
- 10 T-TOK-PF Security and isolation preflight PF: implementation and first record (`10-security-preflight.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/profiles/**`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing `~/.config/opencode/` or the production llama profile.
- Running E0 (T-OCO-3).

## Acceptance tests

- Delete-and-recreate the E0 directory and get an identical manifest hash (OCO-NFR-01).
- PF passes with E0.
- The fixed-prefix measurement is repeatable within 1%.

## Benchmark requirements

One fresh-session fixed-prefix measurement (no task), under PF and the GPU lock.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/E0-profile/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Delete `TO/profiles/E0/`.

## Definition of done

- E0 profile committed with manifest.
- PF record with E0 passing.
- README answers OCO-06.

## Upstream reuse implications

The profile mechanism is generic (agentkit run); the E0 content is workstation data.

## Comments

2026-12-13, implementation (`/implement` of tickets 17-18):

- **Acceptance tests.**
  - PF: PASS. It ran under the workstation policy against the live llama-qwen38, with selftest 34 of 34 and the runner canary passing.
  - Fixed prefix: 3,623 and 3,623, 0 % apart.
  - Delete and recreate: see the next comment, run after the commit. `TO/profiles/profile.test.mjs` also covers it.
- **GPU window**, 12:13–12:17 UTC:
  - It used the stand-in lock.
  - llama-qwen38 was inactive before. It was started, found healthy before and after, then stopped again.
  - Four runs: `oco1-prefix-2026-12-13-r1` and `-r2` (measured), and `oco1-codemode-2026-12-13-r1` and `-r2` (unmeasured).
  - RAM had 116 GiB free.
- **Outside the listed mutation scope:**
  - The evidence under `TO/runs/` and `TO/experiments/E0-profile/`, which the ticket's evidence destination names.
  - Nothing under `~/.config/opencode/` and no llama profile changed.
- **No `run.json` or `results.json`.** The ledger has no `--json` (AI ticket 11), and this qualification has no arms. See the GATE.
- **Finding for later tickets:** no warm reuse across OpenCode runs. The environment block names each run's own workspace path, so llama.cpp cannot reuse r1's prefix in r2.
- **Finding for E5:** E0 has no `execute` at all. Code Mode exists only when an MCP server does. With one, Qwen3.8 used it correctly in one probe.
- **Delete and recreate (OCO-NFR-01): PASS.** After commit `12992b8`, `TO/profiles/E0/` was deleted with `rm -rf` and restored with `git checkout`. Its `manifest.json` was then removed and rebuilt. The rebuilt manifest is byte-identical: sha256 `44ab3cbd0fafe42df1907f1e3ad8401ffb07f5213702fea0d3848f14ee706fc5` before and after. The profile sha256 is unchanged (`42c5f792…262b5`), and `check --host` passes.
- **Review fixes** (code review after `608641d`):
  - The hooks now fail closed: `tokenize.sh` exits non-zero instead of reporting 0 tokens, and `serving.sh` exits non-zero on a missing profile.
  - `gpu-lock.sh release` frees the lock only for its holder.
  - `profile.mjs check --host` hashes in chunks, and now checks the model, which had no path and was skipped.
  - The schema requires a path and a sha256 for every host tool.
  - The README records the departures from the spec's letter: the prefix path, the schema location, the two hashes, the hooks reading AI's files, and that the network deny is the sandbox's.
  - The manifest is now `c9a68758…`. The profile sha256 is unchanged, so `pf-E0-2026-12-13` still admits E0.
  - Not changed: the delete-and-recreate test mainly proves the manifest is deterministic, because the folder comes back from git. The copy-elsewhere test in `profile.test.mjs` is the stronger evidence.
