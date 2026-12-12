# 12: Verify the C-17 measurement unknowns (qualification)

Ticket: T-MET-6
Type: qualification
Status: done
Blocked by: 08, 10
Wave: W2 (complete)
Owning repo: roadmap
Spec: spec-methodology.md MET-ACC-04, MET-PRO-07; Phase 0 C-17
Requirements: MET-ACC-04, MET-PRO-07
Authorisation: authorised by the owner (`/implement` of tickets 11–13, 2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Answer MET-Q1: can OpenCode 2.4.5 pin sampling per provider, and can its DB separate reasoning tokens? Give every UNVERIFIED metric a source or an `unavailable_reason`.

## Deliverables

- One isolated OpenCode session on the ticket-06 toy task with a test profile, inspected for the sampling values actually sent (server log) and reasoning-token fields.
- A table in the ticket comments: metric → source or reason.
- Collector updates if a source is found.

## Dependencies and blocking conditions

- 08 T-MET-2 Collectors: OpenCode DB and export, ledger, resource sampler (`08-collectors.md`)
- 10 T-TOK-PF Security and isolation preflight PF: implementation and first record (`10-security-preflight.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/collect/**` (source additions only)
- `TO/profiles/c17-test/` (throwaway)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing the production llama profile or global OpenCode config.

## Acceptance tests

- The recorded sampling values match the profile's pinned values, or the gap is documented.
- Every M-metric has a source or reason.

## Benchmark requirements

One isolated session, not a measurement. It runs under PF and the runner like any run.

## Resource constraints

GPU-exclusive window: the roadmap runner holds the AI GPU lock (INF-38) for every measured run. No other browser, GPU or CPU-heavy job runs (MET-PRO-06). RAM within the AI policy: RSS + every `--cache-ram` cap ≤ 96 GiB and ≥ 25 GiB free (TOK-NFR-03). Timeout 1.5× the task envelope, with process-group cancellation (TOK-SEC-07). The llama service is checked healthy before and after.

## Evidence destination

Raw: `TO/runs/<run-id>/raw/` (gitignored). Committed: per run `manifest.json` and `run.json`; per experiment `TO/experiments/c17/GATE.md` and `results.json` (TOK-EVD-02), each citing the threshold hash (MET-STA-07). Archive class `screening/` under `~/evidence-archive/token-optimisation/` (TOK-EVD-07).

## Rollback

Delete `TO/profiles/c17-test/`; revert collector changes.

## Definition of done

- MET-ACC-04 holds.
- A correctly executed experiment that ends in REJECT, DEFER or INCONCLUSIVE satisfies this definition of done (TOK-GOV-06).

## Upstream reuse implications

Findings feed the generic collector documentation.

## Result (2026-12-12)

MET-ACC-04 holds. The gate is `TO/experiments/c17/GATE.md`.

**MET-Q1, sampling: yes.** Values set on a model's `body` in the OpenCode v2 config reach llama-server. The run pinned temperature 0.6, top_p 0.95, top_k 20, min_p 0.0 and seed 1234, and `/slots` showed exactly those after the run (it showed the server defaults before).

**MET-Q1, reasoning tokens: not separated, but countable.** With llama.cpp, `tokens.reasoning` is 0 on every message, and the reasoning tokens are inside `tokens.output`. The reasoning text is kept as `reasoning` parts.

## Comments: metric → source or reason

| Metric | Source, or `unavailable_reason` |
|---|---|
| M07 reasoning tokens | **Local providers:** the `reasoning` parts' text, counted with the model tokenizer at capture (`reasoning_tokens` in `capture.json`). These tokens are already inside M06. **Providers that fill `tokens.reasoning`** (the cloud ones in the owner's store): the DB field. |
| M11 generated tool-call tokens | **Unavailable.** The DB keeps each tool call's input as parsed JSON, not the generated text, and llama-server logs only per-request totals. |
| M13 compaction in/out tokens, count | `compaction` messages in the DB, which carry `tokens` (seen on 3 real rows). |
| M25 energy | The sampler's GPU board power (hwmon `power1_average`) × time. CPU RAPL is not read. |

Every other M-metric already had a source or reason from ticket 08. The collector test that every M01–M27 has one still passes.

## Implementation notes

- **Run.** One run, `c17-2026-12-12-1`, of the ticket-06 toy task under a new PF and the runner. The first PF, `pf-c17-2026-12-12`, failed item (b) because the profile allowed `shell` on `*`; the second, `pf-c17-2026-12-12-2`, passed. The run used warm mode so the production llama service was not restarted, and the service was healthy before and after. The evaluator accepted the result. Raw evidence is archived under `screening/`.
- **Collector** (`agentkit/src/collect/`, tests first):
  - `reasoningTexts` in `opencode.ts`.
  - Capture tokenises the reasoning parts.
  - The M07 rule.
  - Verified source and reason texts for M11, M13 and M25, replacing "UNVERIFIED".
  - A fix to the OpenCode version pin: `opencode --version` prints `opencode v2.4.5`, which was recorded whole.
  - The recorded fixture `run.json` changes only in M07's source text.
- **Findings for later tickets:**
  - **No `run.json` until the ledger has `--json`** (AI ticket 11). The inference pin comes only from a ledger reading.
  - **A run folder must lie outside every path the policy denies**, and the workstation policy denies `~/Code`. So `runs_dir` cannot be `TO/runs/`: raw runs go to `~/.local/state/token-optimisation/runs/`, and only `manifest.json` and `run.json` are copied into the repo. The dry run (ticket 14) needs this.
  - **`opencode run` rejects every "ask" permission**, and PF item (b) forbids allowing `shell` on `*`. Benchmark profiles must allow the commands they need by name.
  - **OpenCode's session-title request** reaches the model but has no message in the DB, so ledger totals exceed the DB's by one request.
  - **The GPU lock is a stand-in** (`TO/profiles/c17-test/hooks/gpu-lock.sh`) until INF-38 ships.
- **Rollback.**
  - Delete `TO/profiles/c17-test/`, `TO/experiments/c17/`, `TO/runs/c17-2026-12-12-1/` and `TO/runs/pf-c17-*`.
  - Revert the collector commit.
  - Delete `~/.local/state/token-optimisation/runs/c17-2026-12-12-1` and the archive copy.
