# collect

Collectors that read model, runtime and harness stores after a run (TOK-NFR-04), and the run-record builder (T-MET-2).

Stage: incubation.

- `ledger.ts`: resolves the ledger command from `TOKEN_LEDGER` or a config file's `ledger.command`, runs it with `--json`, checks every row against the format-1 contract (INF-10) and records the commit of the repository the ledger lives in (INF-11). An unknown major `ledger_format` fails closed. `agentkit ledger path|read` (see `agentkit/README.md`).
- `sampler.ts`: the resource sampler. The runner starts it with the agent and stops it after; every `interval_ms` (default 500) it appends one line to `raw/samples.jsonl` with host RAM and CPU from `/proc`, the summed RSS of the agent's process group, and, when the runner config names a `sampler.gpu_device` (a sysfs device directory), VRAM, GTT and board power. `summariseSamples` gives the peaks, the mean CPU and the energy (trapezoids over power).
- `opencode.ts`: reads a copy of OpenCode's database (2.4.5: `session_v2`, `session_message`, `session_part`, JSON in `data`) with Node's built-in `node:sqlite`: assistant and compaction token totals, tool calls and failures, cost, and the tool output texts for tokenising. It never reads message or prompt text into the record.
- `record.ts`: `agentkit collect capture` and `agentkit collect rebuild`.

```
agentkit collect capture <run-dir> --config <collect-config.json>
agentkit collect rebuild <raw-dir> [--out <run.json>]
```

`capture` runs once, after the agent has exited (it refuses while `in_progress` is set or the agent's process group is alive; exit 3). Under `schema/collect-config.schema.json` it copies the run home's OpenCode database to `raw/opencode.db`, reads the ledger rows inside the run's window, the serving settings, the sampling log, the OpenCode and agentkit versions and the tokenizer's counts of the tool outputs and the reasoning parts, and writes `raw/capture.json`. Then it rebuilds.

`rebuild` derives `run.json` (run-record schema version 2) from `raw/` alone, so the same raw folder always gives the same bytes (MET-RUN-05). A missing pin is an error and nothing is written (exit 1). It prints the reconciliation line: the ledger's generated and input tokens against OpenCode's, flagged above 2 % (`RECONCILE_TOLERANCE`).

Measurement conventions:

- Composite values follow M01's `a/b` string form: M13 `prompt/generated/requests`, M14 `primary/delegated` generated tokens (MET-RUN-06 keeps the delegated service apart), M17 `calls/failed`, M20 `peak/first-free` VRAM bytes, M21 `cpu%/samples`.
- C-17, answered by T-MET-6 (ticket 12) on OpenCode 2.4.5 against llama.cpp b13070:
  - **M07.** llama.cpp's OpenAI-compatible API leaves `tokens.reasoning` at 0, and the reasoning tokens are counted inside `tokens.output`: per request, `output` equals the server's generated count. The reasoning text is kept as `reasoning` parts. Capture counts those parts with the configured tokenizer (`reasoning_tokens` in `capture.json`), and M07 is that count, already inside M06 and never added to it. Cloud providers fill `tokens.reasoning` themselves; when it is non-zero, M07 is the DB field.
  - **M11** is null with its reason. The DB keeps each tool call's input as parsed JSON, not the text the model generated, and llama-server logs only per-request totals.
  - **M13** is read from `compaction` messages, which carry `tokens` like assistant messages.
  - **M25** is GPU board power (hwmon `power1_average`) × time, when the runner config names `sampler.gpu_device`. CPU RAPL is not read.
  - **Sampling (MET-PRO-07).** Values set on a model's `body` in the OpenCode v2 config reach llama-server: its `/slots` showed them after the run.
  - **One request is not in the DB.** OpenCode's session-title request goes to the same model and has no message, so ledger totals exceed the DB's by that request. Reconciliation can flag it.
- `raw_manifest_sha256` is the sha256 of the raw folder's file list (`{path, size, sha256}` per file), not of `manifest.json`, which also lists the other evidence folders.
- M15, M18, M22 and M23 have no source yet and are null with a reason. M27 is null without configured `rates`.
- `opencode export` does not exist in OpenCode 2.4.5, and the CodeBurn adapter is optional; neither is built. `opencode stats --json` is not used, because it reads the global store.

Tests: `test/collect/`. The fixture run (`test/fixtures/collect-run/`) is synthetic: `test/collect/opencode-db.ts` writes its database from numbers alone, with no session text. `run.json` there is the expected rebuild, byte for byte.

The ledger contract test (`test/collect/ledger.test.ts`) uses `test/collect/fixtures/ledger-v1.jsonl`, written from the INF-10 field list because the inference repository's `--json` output does not exist yet (its ticket 11). Replace it with a recorded output once that ships.
