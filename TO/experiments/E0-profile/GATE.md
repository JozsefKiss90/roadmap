# E0-profile: the CFG-E0 profile and its fixed prefix (T-OCO-1): PASS (qualification)

Pins: thresholds `TO/thresholds.json` sha256 `11f6ee4f0588f23e9bfde73627b5816468caa72ad63006712efb2072567d7794` (provisional) · OpenCode 2.4.5 · llama.cpp b13070 · model sha256 `1bce504d…c529` (Qwen3.8 27B UD-Q4_K_M) · serving profile sha256 `eb63e076…a46db` · agentkit `6a21522` · profile `TO/profiles/E0`, profile sha256 `42c5f792…262b5` · PF `pf-E0-2026-12-13` (PASS, boot `c137cda7-…`, policy sha256 `660f4679…3abf`)

**Verdict:** the E0 profile is built, passes PF, and its fixed prefix is 3,623 tokens, the same in both fresh sessions. The OCO-06 questions and OCO-Q1 are answered in `TO/profiles/E0/README.md`. This is a qualification with no arms, not a mechanism decision, so there is no KEEP, REJECT or INCONCLUSIVE and no `results.json` (see Caveats). Running E0 on the suite is T-OCO-3.

## Criteria

| Acceptance test (ticket 18) | Result |
|---|---|
| Delete and recreate the E0 directory, and get an identical manifest hash (OCO-NFR-01) | **PASS.** After commit `12992b8`, the folder was deleted, restored from git and its manifest rebuilt. The manifest sha256 is `44ab3cbd…06fc5` before and after, and the profile sha256 is unchanged. `TO/profiles/profile.test.mjs` also proves it for a copy made elsewhere. The review fixes then changed `profile.json`, the hooks and the docs, so the manifest is now `c9a68758…`, while the profile sha256 PF admits is unchanged. |
| PF passes with E0 | **PASS**, `TO/runs/pf-E0-2026-12-13/pf.json`: items (a)–(g), selftest 34 of 34, runner canary PASS. (a) The only configuration source is the run's `home/.config/opencode/opencode.json`. (b) 48 rules; none allows everything, push or any shell command; 3 push and mutation probes denied. (c) No plugin and no MCP server. (d), (e) One model, one provider, at 127.0.0.1:8081. It ran under the workstation isolation policy itself, against the live llama-qwen38 service, so the record admits measured E0 runs. |
| The fixed-prefix measurement is repeatable within 1 % | **0 %.** Runs r1 and r2: `prompt_total` of the first request 3,623 and 3,623 (token ledger), OpenCode `tokens.input` 3,623 and 3,623. |

## Correctness

Two measured runs, `oco1-prefix-2026-12-13-r1` and `-r2`, of the probe task `TO/profiles/E0/probes/prefix-task.json`: a fresh session on roadmap at N_BASE `4f71b89` whose only instruction is to reply READY without a tool. They ran under the runner with E0's arm and runner config: the workstation policy, the JQS-07 strip (no violations), the stand-in GPU lock, the sampler, warm mode, and the health check before and after. Each answered READY in one request and no tool call. Each was evaluated `accepted`, with the probe's trivial evaluator (`true`), which only gives the runs an outcome.

Two unmeasured probe runs answer OCO-06 Q1: `oco1-codemode-2026-12-13-r1` (E0 with `execute` allowed and no MCP server: no `execute` tool is offered) and `-r2` (with a one-tool MCP stdio server: Qwen3.8's one `execute` call returned the right sum).

## Primary metrics

| Metric | r1 | r2 |
|---|---|---|
| M26 fixed prefix (first request `prompt_total`) | 3,623 | 3,623 |
| Reused from the server cache | 0 | 0 (see Caveats) |
| Generated | 38 | 38 |
| Prefill | 3.81 s | 3.78 s |
| M04 wall clock | 13.4 s | 13.3 s |

## Failures

- **No `run.json`** for either run, as in ticket 12. The rebuild needs the inference commit pin, which comes only from a `--json` ledger reading, and the token ledger has no `--json` yet (AI ticket 11, not authorised). The ledger rows were read with `token-ledger.py --ledger <raw>/ledger.csv` instead, and `raw/capture.json` holds every other pin.

## Caveats

- **No warm reuse across runs.** OpenCode's environment block names the run's own workspace path, so r2's prefix is not byte-identical to r1's and the server evaluated all 3,623 tokens again. Warm mode cannot give cross-run cache hits for any OpenCode arm until the path is the same in every run. That needs a fixed sandbox path for the workspace, which is a runner change.
- **The sampling read-out** (`/slots`, captured after the probe runs) shows the Code Mode probe's last request, whose arm carries E0's `body` unchanged: temperature 0.6, top_p 0.95, top_k 20, min_p 0, seed 1234. It shows only the last request.
- **One Code Mode probe** is one success, not a reliability figure.
- **The GPU lock is the stand-in** (`hooks/gpu-lock.sh`) until INF-38 ships. llama-qwen38 was inactive before the window. It was started for PF and the runs, found healthy before and after, and stopped again, so it is left as it was found. No other GPU job ran.
- **No `results.json`.** `analyse` compares a control arm with a treatment arm, and this qualification has neither.
- The thresholds are provisional.

## Files

- Profile: `TO/profiles/E0/` (manifest, README with the OCO-06 answers, DEVIATIONS) and the mechanism `TO/profiles/profile.mjs`.
- PF: `TO/runs/pf-E0-2026-12-13/pf.json` and its `manifest.json`.
- Runs: archive `~/evidence-archive/token-optimisation/screening/`. Committed copies of the manifests are in `TO/runs/<run-id>/manifest.json`. Manifest sha256s:
  - `oco1-prefix-2026-12-13-r1`: `8be15b32ad4b7647134c75b93dc0164cec5978360995d21c74c9ebb71d42513d`
  - `oco1-prefix-2026-12-13-r2`: `609ec8211043831d6dc1b82a1a9d0b5789c6500a2e14a1051264d98dfb3df07d`
  - `oco1-codemode-2026-12-13-r1`: `440ab85e07312110efeb0d9bd38f2b064136eece2c60be02f13c861211c85a73`
  - `oco1-codemode-2026-12-13-r2`: `fb5ca6cbe43c1dd78e62acbe07f77a774c3c1c4566a48a365d19337075c419a4`
- Offline probes (no model): `TO/runs/oco1-probes-2026-12-13/manifest.json` (sha256 `5b7af79a…c446`), with raw `tool-output/` and `config-precedence/`.
