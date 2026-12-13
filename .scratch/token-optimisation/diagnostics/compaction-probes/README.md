# Compaction probes for OpenCode 2.4.5 (ticket 49)

These probes are the evidence for §2 of `../../dry-run-diagnostics.md`. They run the pinned OpenCode binary (`opencode v2.4.5`, sha256 starting `2447043d446e3de3`) against a scripted stub endpoint on loopback. No model is loaded and the GPU is not used.

## How a probe runs

- `probe.sh` copies CFG-E0's OpenCode config into a private home under `runs/<name>/home`, points the provider at the stub, merges the probe's config patch, creates a work tree of 40 text files and runs `opencode run`.
- `stub2.py` answers with scripted tool calls and logs every request it receives. `mkscript.py` and `mkspecial.py` write the scripts.
- `dbdump.py` prints the stub's request table and the rows OpenCode stored in its database.
- `probes.sh <name>` holds the table of short probes. Each `run-<name>.sh` calls it or `probe.sh`.
- `run-config-validation.sh` reads candidate config blocks back with `opencode debug config --standalone`. Its output is `config-validation-results.txt`.
- `run-binary-facts.sh` prints the compaction fragments of the minified code inside the binary. Its output is `binary-facts.txt`. It is a static reading, not a probe.
- Run outputs (`runs/`, `scripts/`, `config-validation/`) are not committed. All content in them is synthetic.

Run one with `./run-a20k.sh [port]`. Most take a few seconds. The two timeout probes take about five minutes each.

## Who ran what

- A background agent wrote the harness and ran every probe once on 2026-12-13.
- The session that wrote the report then re-ran eight of them and got the same request sequences: `config-validation` (12 cases, identical output), `a20k`, `bg-off`, `auto-off`, `real131k`, `real131k-bg-off`, `ends-first` and `header-timeout-setting`.
- For the others, the report's statements were read from the first run's request tables and stored rows, not from the agent's summary.

## Probes

Window and output limits are CFG-E0's (131,072 and 16,384) unless the probe says otherwise. "20K" means a 20,000-token window with a 4,096-token output limit, which puts the threshold at 17,000.

| Probe | Setting | What it shows |
|---|---|---|
| `config-validation` | 12 config blocks | Which keys are accepted, renamed or dropped |
| `a20k`, `a40k`, `a20k-out16k` | 20K, 40K, 20K with 16,384 output | When a background summary is requested and applied. The output limit does not move the threshold |
| `real131k` | CFG-E0 limits, scripted usage | The same on CFG-E0's limits: requested at an estimate of 58,400, applied at 112,400 |
| `bg-off`, `real131k-bg-off` | `compaction.background: false` | No summary ahead of time. One synchronous summary at the threshold |
| `bg-off-keep` | background off, `keep.tokens: 700` | Recent context kept by a synchronous summary |
| `auto-off`, `overflow-auto-off` | `compaction.auto: false` | No summary at all. The session fails when the server refuses the context |
| `overflow` | 20K, server refuses a request | Compaction on a context-size error, then the session continues |
| `buffer-num`, `buffer-pct` | `compaction.buffer: 5000`, `"50%"` | The threshold is the window less the buffer |
| `keep-small`, `keep-zero` | `keep.tokens: 500`, `0` | No effect on a background summary |
| `agent-request` | `agents.compaction.system` and `.request.body` | Accepted, with no effect on the summary request's body or system prompt |
| `agent-model` | `agents.compaction.model` on a second provider | The summary goes to the other endpoint |
| `agent-model-same` | a second model entry of the same provider | The summary takes that entry's output limit |
| `ends-first` | 20K, the run ends before the threshold | A completed summary that is never applied leaves no message row |
| `cancel-on-exit` | 20K, the summary still streams at the end | A cancelled summary leaves no row and no token count |
| `turn-end` | 20K, threshold crossed by the final answer | A summary requested at the end of a turn |
| `fell-behind`, `fell-behind-inflight`, `fell-behind-default-log` | CFG-E0 limits, large assistant messages | A summary is replaced when the conversation runs too far past it |
| `tail-too-long` | CFG-E0 limits | A summary is discarded at application when the tail since it is too long |
| `summary-length` | 20K, the summary ends at its output limit | The session fails |
| `summary-bad-template` | 20K, the summary ignores the template | Retried once each time, then the session fails |
| `serial-short`, `parallel-short`, `serial-queue` | 20K, one slot or several | A summary and a chat request are sent together. On one slot the second waits |
| `timeout-chat-headers`, `timeout-summary-headers` | 20K, headers withheld for 330 s | The client gives up after 300 s and sends the same request again |
| `header-timeout-setting` | 20K, `headerTimeout: 3000` | Four attempts with a growing pause, then a failure |
| `cache-ttl`, `cache-ttl-control` | 20K, `cache.ttl: 35s` | No background summary when the last reply is older than the cache lifetime less 30 s |
| `statefile`, `statefile-slow`, `statefile-pre`, `statefile2`, `statefile3` | 20K, an instruction file the agent rewrites | Whether the file's current content is in the context after a compaction |

## Departures from the probe plan

- `opencode --version` was run three times with the normal home (twice by the agent, once by the reporting session). Each call appended to OpenCode's own log there. The log was not read.
- The agent's first probe let OpenCode download its public model catalogue into the private home. Later probes set `OPENCODE_DISABLE_MODELS_FETCH=1`.
- The global OpenCode config was not read or changed.
