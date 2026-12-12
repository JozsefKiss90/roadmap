# c17: C-17 measurement unknowns (MET-Q1): PASS (qualification)

Pins: thresholds `TO/thresholds.json` sha256 `11f6ee4f0588f23e9bfde73627b5816468caa72ad63006712efb2072567d7794` (provisional) · OpenCode 2.4.5 · llama.cpp b13070 · model sha256 `1bce504d…c529` (Qwen3.8 27B UD-Q4_K_M) · serving profile sha256 `eb63e076…a46db` · agentkit `a5de42f` + the ticket 12 collector changes · PF `pf-c17-2026-12-12-2` (PASS, boot `0a07873d-…`)

**Verdict:** MET-ACC-04 holds. Every C-17 metric has a source or an `unavailable_reason`. MET-Q1: OpenCode 2.4.5 can pin sampling per model. Its database does not separate reasoning tokens for llama.cpp providers, but it keeps the reasoning text, so M07 has a source. This is a qualification with one session, not a mechanism decision: there are no arms, so there is no KEEP, REJECT or INCONCLUSIVE and no `results.json` (see Caveats).

## Criteria

| Acceptance test (ticket 12) | Result |
|---|---|
| The recorded sampling values match the profile's pinned values, or the gap is documented | **Match.** Pinned in `arm.json` and in the OpenCode model `body`: temperature 0.6, top_p 0.95, top_k 20, min_p 0.0, seed 1234. llama-server `/slots` after the run: temperature 0.6 (float32 0.6000000238), top_p 0.95, top_k 20, min_p 0.0, seed 1234. Before the run, the same slot showed the server defaults: temperature 1.0, min_p 0.05, random seed. |
| Every M-metric has a source or a reason | **Yes**, see Primary metrics. The four UNVERIFIED metrics (M07, M11, M13, M25) are resolved. |

## Correctness

One run, `c17-2026-12-12-1`, of the ticket-06 toy task (`TO/profiles/c17-test/task.json`: make `app/main.txt` say "hello world"). It ran under the runner with the workstation isolation policy, a stand-in GPU lock and the sampler, in warm mode. The evaluator, run with the held-out check from a separate fixtures repository, gave `accepted`, with visual review n/a. The llama service passed its health check before and after the run.

## Primary metrics

| Metric | Source, or reason | This run |
|---|---|---|
| M07 reasoning tokens | **Source.** With llama.cpp, `tokens.reasoning` is 0 on every message: 0 of 177 local qwen38 messages in the owner's OpenCode store have it, against 230 of 362 cloud messages. The reasoning tokens are inside `tokens.output`, which equals the server's generated count per request: 102, 77, 87, 258, 44. The reasoning text is kept as `reasoning` parts, which capture now counts with the model's tokenizer (`llama-tokenize`). | 274 of 568 generated tokens |
| M11 generated tool-call tokens | **Unavailable.** The DB keeps each tool call's input as parsed JSON, not the text the model generated, and llama-server logs only per-request totals. | null |
| M13 compaction tokens and count | **Source.** `compaction` messages carry `tokens` like assistant messages: 3 rows in the owner's store, each with input, output and cache read. | 0/0/0 (no compaction) |
| M25 energy | **Source.** GPU board power (hwmon `power1_average`) × time, sampled every 500 ms. CPU RAPL is not read. | 8188 J over 29 s |
| MET-PRO-07 sampling sent | **Source.** llama-server `/slots`, read after the run (`TO/profiles/c17-test/hooks/sampling-log.sh`). It shows only the last request. | as Criteria |

## Failures

- **No `run.json`.** The rebuild refuses it because the inference commit pin is missing. The pin comes only from a successful ledger reading, and `~/AI/tools/token-ledger.py` has no `--json` yet (AI ticket 11, INF-10). Raw capture is complete otherwise: `raw/capture.json` holds every pin but that one.
- **One of four tool calls failed:** a `shell` call, rejected with `permission.rejected` because `opencode run` cannot ask. PF item (b) forbids allowing `shell` on `*`, so a benchmark profile has to allow the commands it needs by name.

## Caveats

- **One extra request.** The server served six requests and the DB holds five. The missing one is task 9: 506 prompt and 116 generated tokens, 36 s before the first agent turn. It is probably OpenCode's session-title request to the same model. Ledger totals will exceed the DB's by it, and reconciliation can flag a gap above 2 %.
- **The run folder is outside the repo.** It is `~/.local/state/token-optimisation/runs/`: the workstation policy denies `~/Code`, and the runner refuses a run folder inside a denied path. The first attempt failed that way and left nothing to keep. Only `manifest.json` is copied into `TO/runs/c17-2026-12-12-1/`.
- **The GPU lock is a stand-in** (`hooks/gpu-lock.sh`, a `mkdir` lock) until INF-38 ships. The window was kept exclusive by hand: no other GPU job was running.
- **Warm mode, so no cold reset.** This avoided restarting the production llama service. The cache condition was recorded as not satisfied: there was no earlier run.
- **The sampling read-out shows only the slot's last request**, not every request.
- **No `results.json`.** `analyse` compares a control arm with a treatment arm, needs run records, and this qualification has neither. Writing one by hand would fabricate arms.
- The thresholds are provisional.

## Files

- Run evidence: archive `~/evidence-archive/token-optimisation/screening/c17-2026-12-12-1`, manifest sha256 `8da5848fca3df2aa3936b627505ad660e14c66a945bd5f5d7118dbce10bf7b52`. Committed copy `TO/runs/c17-2026-12-12-1/manifest.json`.
- PF: `TO/runs/pf-c17-2026-12-12-2/pf.json` (PASS). `TO/runs/pf-c17-2026-12-12/pf.json` is the first attempt, which failed item (b) because the profile allowed `shell` on `*`.
- Profile, task and hooks: `TO/profiles/c17-test/` (throwaway).
- Collector changes: `agentkit/src/collect/opencode.ts` (`reasoningTexts`), `agentkit/src/collect/record.ts` (M07 rule, `reasoning_tokens`, the OpenCode version pin), `agentkit/src/collect/README.md`.
