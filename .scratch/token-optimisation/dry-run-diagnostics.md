# Dry-run diagnostics (tickets 19 and 49)

Status: final for ticket 49, 2026-12-13, except the second pass over the reasoning classes, which waits for a local reviewer (§3). Diagnostic measurements from one repetition of four tasks. They are not qualified baseline results and decide nothing.

- **Source.** The raw evidence of `dry-run-{H01,H08,N02,N07}-E0-r1`: the ledger rows in `raw/capture.json`, the OpenCode run database and `raw/runner.json`. The committed records, `GATE.md` and `results.json` are unchanged.
- **Reproduce.** `python3 .scratch/token-optimisation/dry-run-diagnostics.py` (read-only, CPU only). It prints every number in §1 and §3 to §7, and no prompt, reasoning, tool output or command argument. The compaction statements of §2 come from the probes in `diagnostics/compaction-probes/`.
- **Changed since the first pass.** §2 is verified on the pinned OpenCode 2.4.5. §3 has the reasoning classes. §5 classifies every rejected operation and gives a validity verdict for each task. §7 gives candidate values for E8r and E8o. One first-pass statement is corrected: N07 was not rejected on a held-out subtest (§5).

## 1. Where the time went

The ledger gives each request's completion time, prompt-evaluation seconds and decode seconds. The OpenCode database gives each message's and each tool call's start and end. Each second of a run is assigned to one row only, in the order of the rows, so nothing is counted twice.

| Seconds | H01 | H08 | N02 | N07 | All four | Share |
|---|---:|---:|---:|---:|---:|---:|
| Decode, requests with an OpenCode message | 3,087.7 | 2,249.3 | 1,110.5 | 473.5 | 6,921.1 | 65.9 % |
| Prompt evaluation, the same requests | 190.9 | 301.8 | 226.5 | 30.9 | 750.1 | 7.1 % |
| Compaction summaries that were applied | 336.3 | 880.7 | 200.8 | 0 | 1,417.8 | 13.5 % |
| Compaction summaries that were never applied | 414.7 | 534.9 | 238.6 | 0 | 1,188.2 | 11.3 % |
| Tool execution | 0.3 | 0.5 | 0.4 | 71.2 | 72.4 | 0.7 % |
| Start-up (run start to the first message) | 4.5 | 6.5 | 7.5 | 7.5 | 25.9 | 0.25 % |
| Cancellation and cleanup (timeout to run end) | 4.6 | 6.8 | 7.9 | 0 | 19.3 | 0.18 % |
| Model-request overhead (inside a message, server idle) | 3.4 | 7.2 | 4.0 | 2.4 | 17.0 | 0.16 % |
| Agent exit and teardown | 0 | 0 | 0 | 0.9 | 0.9 | 0.01 % |
| Unattributed | 12.2 | 69.2 | 11.6 | 0.3 | 93.3 | 0.9 % |
| **Wall clock (M04)** | 4,054.6 | 4,056.8 | 1,807.9 | 586.6 | 10,505.9 | 100 % |

- **Decode is 90.6 % of execution time**, not the estimated 87.5 %: 9,519.2 s of decode over all 171 ledger requests (H01 94.6 %, H08 90.3 %, N02 85.6 %, N07 80.7 %). Prompt evaluation is 757.9 s, 7.2 %.
- **The server was busy for 97.8 % of the time.** Tool execution is under one second in H01, H08 and N02. Only N07 ran anything slow: one `npx tsc` call of 70.2 s. That call compiled nothing: it failed fetching a compiler, because the workspace had no dependencies (§5).
- **Unattributed time is the request in flight at cancellation.** In the three timeouts the last ledger row ends 11.8 s, 68.5 s and 11.3 s before the timeout, and the server had been busy without a gap until then. That request has no ledger row, so its tokens are unknown (§6).
- **Overlaps.** Tool calls never overlap a server request. The one real overlap is queueing: six times OpenCode created the next assistant message while the single server slot was still writing a summary (34–239 s each), and a seventh was still queued when H08 timed out. The table counts those seconds once, as summary time.
- **Verification.** The held-out evaluator runs after the agent exits, outside M04. Its duration is not recorded. `eval.json` was written 33.0, 463.2, 5.2 and 4.1 s after the end of H01, H08, N02 and N07, so each evaluation took at most that long, its dependency install included. Verification by the agent itself is in tool execution: none in H01, H08 or N02, and four `node --test` calls and one `tsc` call in N07. No check that needs an installed package could have run, because the workspace had no dependencies (§5).
- **Correction.** An earlier version said the evaluator took under one second, from the times of its log. The log is written once, when the command ends, so its times say nothing about the duration.

## 2. Compaction: a quarter of the time, verified on OpenCode 2.4.5

### What the dry run shows

Seven requests have the shape of a summary: 589 or 707 new prompt tokens on a fully cached prefix, then 5,275–13,809 generated tokens.

| Run | Written at prompt depth | Generated | Decode s | Summary kept | Applied at prompt depth | Next prompt |
|---|---:|---:|---:|---:|---:|---:|
| H01 | 60,042 | 8,774 | 335.2 | 1,974 | 105,152 | 9,241 |
| H01 | 57,532 | 10,832 | 413.5 | — | never (run ended at 92,482) | — |
| H08 | 59,777 | 9,667 | 370.6 | 2,254 | 108,550 | 12,624 |
| H08 | 64,179 | 13,025 | 507.8 | 2,844 | 99,149, then a 31,829-token read | 12,020 |
| H08 | 60,579 | 13,809 | 533.7 | — | never (run ended 75 s later) | — |
| N02 | 57,993 | 5,275 | 199.8 | 2,021 | 105,101 | 10,072 |
| N02 | 56,675 | 6,280 | 237.5 | — | never (run ended at 85,205) | — |

- **Cost.** 2,606 s, which is 24.8 % of all execution time (H01 18.5 %, H08 34.9 %, N02 24.3 %), and 67,662 generated tokens, 27.3 % of M06.
- **Four were applied and three never were.** The three have no OpenCode message. Each came after the last applied compaction, and the run ended before the conversation reached the threshold again. With them classified, the reconciliation residual is 0 generated tokens and 36, 65 and 34 input tokens.
- **Every identical repeat read follows an applied compaction.** 25 read calls repeat an earlier call with the same path and range. They returned 126,592 tokens, 28.2 % of all read output. In all 25 a compaction was applied between the two reads. No read repeats without one, and no other tool call repeats at all.
- **Most summary output is not kept.** The four applied summaries generated 36,741 tokens and kept 9,093 (24.7 %). The database stores no reasoning for a summary, so the rest cannot be attributed.

### What OpenCode 2.4.5 does

Verified by experiment on the pinned binary against a stub endpoint, CPU only. Each statement names its probe (`diagnostics/compaction-probes/README.md`). "Binary" marks a statement read from the code inside the pinned binary. Such a statement agrees with the probes but no probe isolates it. Documentation of the current release was not used as evidence.

**Settings**

| Setting | Effect on 2.4.5 | Evidence |
|---|---|---|
| `compaction.auto: false` | No summary is requested or applied. The context grows until the server refuses it, and the session then fails | auto-off, overflow-auto-off |
| `compaction.background: false` | No summary ahead of time. One synchronous summary when the threshold is reached | bg-off, real131k-bg-off |
| `compaction.buffer` (tokens or `"N%"`) | The threshold is the window less the buffer. Default buffer: 15 % of the window, and at least 16,000 from a 32,000-token window up | buffer-num, buffer-pct; default: binary |
| `compaction.keep.tokens` | How much recent conversation a synchronous summary keeps. No effect on a background summary | bg-off-keep, keep-small, keep-zero |
| `agents.compaction.model` | The summary goes to another model entry or provider and takes that entry's output limit | agent-model, agent-model-same |
| `agents.compaction.system`, `agents.compaction.request.body` | Accepted, with no effect on the summary request's body or system prompt. Request headers were not observable | agent-request |
| `prune`, `tail_turns`, `threshold`, `model`, `prompt`, `maxTokens`, `reasoningEffort`, and values of the wrong type | Dropped without a message, exit 0. `reserved` is read as `buffer` and `preserve_recent_tokens` as `keep.tokens` | config-validation |

- No setting bounds a summary's output or its reasoning.
- A config must be read back with `opencode debug config --standalone` before a run, because a misspelt key is dropped in silence.

**The life of a summary.** CFG-E0's window is 131,072, so its threshold T is 131,072 − 19,660 = 111,412 (binary; real131k bounds it between 110,427 and 112,427).

| Stage | When | What the run database records | Evidence |
|---|---|---|---|
| Requested | The estimate for the next request reaches T − min(60,000, (T − F) / 2), where F is the prompt of the first request in the current context: about 57,500 on CFG-E0's first stretch. It is sent together with that chat request and covers the conversation up to the request before | Nothing | a20k, a40k, real131k, parallel-short; formula: binary |
| Not requested | Background or all compaction is off, or the last reply is older than the cache lifetime less 30 s (270 s by default) | Nothing | bg-off, auto-off, cache-ttl |
| Completed | The server finishes it | Nothing yet | ends-first |
| Applied | The estimate for the next request reaches T | One `compaction` row, created at application, with the token counts of the summary request | a20k, real131k |
| Never applied | The run ends first | No row. Its input tokens are in the session's totals only | ends-first |
| Cancelled in flight | The run ends while it streams | No row, and no token count anywhere | cancel-on-exit |
| Replaced | The conversation ran too far past it, and a second summary is requested | No row for the first. One log line | fell-behind, fell-behind-default-log |
| Discarded | At application the conversation since the summary is too long (over 40 % of the cap: binary). A synchronous summary of the whole conversation is written instead | No row for the discarded one. One log line | tail-too-long |
| Failed | The summary ends at its output limit, ignores the template, or gets no response headers in four attempts. A failed background summary is tried again later. A failed synchronous summary fails the session | One `compaction` row with status `failed`, and the session ends as failed | summary-length, summary-bad-template, header-timeout-setting |

- **The estimate** is the last request's measured prompt and output plus an estimate of what was added since (binary). real131k did not apply at 110,427 and applied at 112,427.
- **The dry run agrees.** Its summaries were requested at prompt depths of 56,675–64,179. Its four applications came at 99,149–108,550, each followed by output and tool results that carry the estimate past T (the one at 99,149 by a 31,829-token read).

**Staleness at application.** On CFG-E0 a background summary is requested near 57,500 and applied near 111,400. It does not cover the 54,000 tokens of work between the two points.

**What is retained and what is discarded** (a20k, real131k, keep-small, keep-zero)

- After an application the context is the system prompt with its instruction files, the tool definitions, and one user message that holds the summary and a `<recent-context>` block.
- The recent-context block is the work since the summary was requested, serialised, with each tool result cut to 1,250 characters: four results in 5,308 characters in a20k, seven in 9,289 in real131k.
- **The original user prompt is no longer a message.** The task statement survives only as far as the summary restates it.
- So a file read after the summary was requested survives as its first 1,250 characters. This matches the dry run: every repeat read follows an applied compaction, and the prompt after an application is 9,241–12,624 tokens.
- **A synchronous summary** (background off) covers the whole conversation. With the default `keep.tokens` the next context held the summary and no recent context at all (bg-off, real131k-bg-off). With `keep.tokens: 700` it held 2,654 characters of it (bg-off-keep). Why the default (15,000: binary) kept nothing is not explained.

**Queueing and retries**

- A summary and its chat request are sent together (parallel-short). On one slot the second waits for the first: in serial-short the chat request arrives at 8.5 s and starts at 18.5 s, when the summary ends. On CFG-E0's single slot a "background" summary is not in the background.
- **The 300-second pattern is verified: it is a header timeout with a retry.** The client waits 300 s for response headers, closes the connection and sends the identical request again about 2 s later. In timeout-chat-headers the request is closed at 301.7 s and sent again at 303.8 s. timeout-summary-headers shows the same for a summary. The default is 300,000 ms (binary), and the provider setting `headerTimeout` changes it (header-timeout-setting).
- There are four attempts, with pauses of about 2, 5 and 9 s (header-timeout-setting, with a 3 s timeout: sent at 1.5, 6.2, 13.9 and 26.1 s). After the fourth the summary failed, and when the synchronous one failed too the session ended as failed.
- This explains the dry run. In all five cases where a summary took longer than 300 s, the next assistant message was created about 302 s after the summary began: the queued chat request got no headers, was closed and was sent again.
- **Not verified**, because they need the real server, which this increment may not start: whether llama.cpp sends response headers before a request gets its slot; whether it still processes a request whose client has gone; `chunkTimeout` and the whole-request `timeout`. If an abandoned request is still processed, server time is spent with no client to record it.

**The summary's output limit**

- Under CFG-E0's limits the summary request's output limit was 16,384, the model entry's `limit.output` (real131k). In a 20,000-token window it was 3,000 whatever the entry's limit (a20k, a20k-out16k). With a second model entry it was that entry's (agent-model-same: 1,500).
- A summary that ends at its limit fails the session (summary-length). This binds E8o (§7).

### Feasibility of the E8b arms (OCO-56)

| Arm | Verdict on 2.4.5 | How | Evidence | Still open |
|---|---|---|---|---|
| E8b.1 Disable background compaction | **Supported by configuration** | `compaction.background: false` | bg-off, real131k-bg-off | What a synchronous summary keeps under the default `keep.tokens` |
| E8b.2 Synchronous, just in time | **The same setting as E8b.1.** With background off, the only summary is synchronous and comes at the threshold. It is not a separate arm on 2.4.5 | as E8b.1 | bg-off | Its parameters: `compaction.buffer` moves the threshold, `keep.tokens` sets the kept tail |
| E8b.3 Bounded reasoning and output for the summary | **Work-around only.** No setting bounds a summary | A second entry for the same model through `agents.compaction.model`, with its own `limit.output` and request body | agent-request, agent-model-same, summary-length | A summary that reaches its limit fails the session, so the bound is safe only with reasoning off or small on that entry. Whether the template honours that is ticket 55's stage 1 |
| E8b.4 Deterministic task-state preservation | **Work-around only, and not reliable yet.** 2.4.5 has no compaction hook (binary: no occurrence of the hook names) | A file listed in `instructions` that exists when the session starts is read again at a compaction | statefile-pre (the file's current content is in the system prompt afterwards), statefile (a file created during the session is not), statefile2 against statefile3 (for `AGENTS.md` it depended on timing) | A plugin route was not tested |
| E8b.5 Another local model for the summary | **Supported by configuration** | `agents.compaction.model` naming another provider's model | agent-model | Conditional, as the owner decided. A second model on one GPU is a resource question for ticket 57 |

- **Turning compaction off altogether is not an arm.** With `compaction.auto: false` the session fails when the server refuses the context (overflow-auto-off).
- **E8b.1 goes first**, as the owner decided. On the dry run's numbers it removes the three summaries that were never applied (1,188 s, 11.3 % of the time) and the 300 s waits of queued requests. It does not remove the applied ones, and a synchronous summary covers about twice the context of a background one. This is arithmetic on one repetition, not a forecast.

## 3. Reasoning

| | H01 | H08 | N02 | N07 | All four |
|---|---:|---:|---:|---:|---:|
| Assistant requests | 36 | 64 | 34 | 30 | 164 |
| Generated in assistant requests | 79,421 | 58,423 | 28,735 | 13,855 | 180,434 |
| Identified reasoning (M07) | 75,778 | 49,651 | 23,692 | 8,477 | 157,598 |
| Reasoning share of assistant output | 95.4 % | 85.0 % | 82.4 % | 61.2 % | 87.3 % |
| Reasoning share of all generated (M06) | 76.5 % | 52.3 % | 58.8 % | 61.2 % | 63.5 % |
| Median reasoning per request | 819 | 174 | 208 | 75 | — |
| Requests over 4,000 reasoning tokens | 5 | 3 | 1 | 0 | 9 |
| Their share of the run's reasoning | 67.9 % | 31.8 % | 17.0 % | 0 | — |
| Their decode time, share of wall clock | 50.4 % | 15.9 % | 9.8 % | 0 | — |

- **The 63.5 % share understates reasoning.** It divides by all generated tokens, and the 67,662 summary tokens have no reasoning attribution. Within assistant requests the share is 87.3 %.
- **Reasoning is concentrated.** In H01, five requests hold two thirds of the reasoning and half of the run.
- **Output-cap exhaustion.** One H01 request, at a depth of 105,152, generated 16,384 tokens of reasoning, hit `n_predict`, and produced no tool call and no text. It took 713 s, 17.6 % of the run.
- **Reasoning stays in the context.** Each request's reasoning is sent again with every later request (§4). It is cached, so it costs little prompt evaluation, but it fills the window.
- **What the reasoning achieved.** H01, H08 and N02 changed no file and ran no test or build. None could have run a check that needs an installed package: the workspace had no dependencies (§5). All of their reasoning accompanied reading. N07 changed one file.

### Reasoning by function (first pass)

- **Rubric.** `diagnostics/reasoning-rubric.md`, version 1, committed before the first pass (`24472ae`, amended once in `eeae9cf`, also before it).
- **First pass.** The script's deterministic classifier. It reads the text on the machine and prints counts only.
- **Assessed.** Requests with more than 200 reasoning tokens: 77 of 164. The rest is the row "below the assessment threshold".
- **The rows sum to M07 in every run.** The script asserts it.

| Reasoning tokens | H01 | H08 | N02 | N07 | All four | Share |
|---|---:|---:|---:|---:|---:|---:|
| Necessary planning | 50,665 | 42,130 | 16,789 | 2,758 | 112,342 | 71.3 % |
| Productive diagnosis | 0 | 0 | 4,032 | 2,108 | 6,140 | 3.9 % |
| Repeated reasoning | 0 | 0 | 0 | 0 | 0 | 0 % |
| Redundant exploration | 7,977 | 516 | 1,769 | 0 | 10,262 | 6.5 % |
| Unsuccessful repair | 0 | 0 | 0 | 2,058 | 2,058 | 1.3 % |
| Unclassifiable | 16,384 | 4,354 | 0 | 490 | 21,228 | 13.5 % |
| Below the assessment threshold | 752 | 2,651 | 1,102 | 1,063 | 5,568 | 3.5 % |
| **Identified reasoning (M07)** | 75,778 | 49,651 | 23,692 | 8,477 | 157,598 | 100 % |

A request's decode time is split by tokens, so its reasoning gets the reasoning's share of the generated tokens.

| Decode seconds of that reasoning | H01 | H08 | N02 | N07 | All four | Requests |
|---|---:|---:|---:|---:|---:|---:|
| Necessary planning | 1,937.4 | 1,650.4 | 649.5 | 94.3 | 4,331.6 | 60 |
| Productive diagnosis | 0 | 0 | 172.7 | 70.1 | 242.8 | 3 |
| Repeated reasoning | 0 | 0 | 0 | 0 | 0 | 0 |
| Redundant exploration | 280.4 | 18.1 | 60.2 | 0 | 358.6 | 5 |
| Unsuccessful repair | 0 | 0 | 0 | 71.9 | 71.9 | 4 |
| Unclassifiable | 712.9 | 160.9 | 0 | 17.1 | 890.9 | 5 |
| Below the assessment threshold | 25.8 | 96.5 | 40.6 | 36.2 | 199.1 | 87 |

- **Necessary planning is a structural class, and a wide one.** It holds every request whose reasoning led to a call not made before, which in H01 and H08 means reading a new file. It does not say the amount was needed: 45,595 of its tokens (H01 29,802, H08 15,793) are in requests of more than 4,000 reasoning tokens.
- **Unclassifiable** is mostly one H01 request: 16,384 tokens that ended at the output cap with no call.
- **Redundant exploration.** Five requests re-issue calls made earlier in the run. In all five a compaction had been applied since the earlier call.
- **Unsuccessful repair** is all N07: four requests that retried the refused commit (§5).
- **Repeated reasoning: none found.** The rule finds near-verbatim repetition only (half of the five-word sequences shared). Reasoning that covers the same ground in other words is not detected. It is the first pass's weakest rule.
- **Summaries.** Their 67,662 generated tokens, 27.3 % of all generated, have no stored reasoning. They are unclassifiable and not estimated.
- **A failed run does not make its reasoning wasteful.** The classes judge each request's function. By this rubric the three runs that timed out are 66.9 %, 84.9 % and 70.9 % necessary planning.

### Second pass (not done)

- **Sample.** Seed 20261213, stratified by run and by reasoning-token tercile within the run, two requests per stratum: 24 of the 77 assessed requests, holding 46,221 of the 152,030 assessed tokens. The indices are in `diagnostics/review-sample.json`.
- **Kit.** `python3 .scratch/token-optimisation/diagnostics/review-kit.py` shows each sampled request on the terminal, never shows the first-pass class, and writes indices and class names only. `--resolve` then records, for each disagreement, the class kept and one of four fixed reasons.
- **Agreement: not available.** Raw content stays on the machine and no cloud assessment is authorised, so the second pass waits for the owner or a local reviewer. Once `diagnostics/review-second-pass.json` exists, the script reports raw agreement, Cohen's kappa, token-weighted agreement and each resolution.
- The kit and the agreement report were exercised with dummy answers written outside the repository. Those figures mean nothing and are not reported.
- **Until the second pass exists, the class counts are a structural first pass.** They should not be cited as the function of the reasoning.

## 4. Context growth and the prompt cache

Growth is the increase in prompt depth between consecutive assistant requests, 587,520 tokens in all.

| Source | H01 | H08 | N02 | N07 | All four | Share |
|---|---:|---:|---:|---:|---:|---:|
| Tool output | 112,494 | 185,337 | 128,500 | 19,566 | 445,897 | 75.9 % |
| Reasoning kept from earlier requests | 54,524 | 37,488 | 18,012 | 8,233 | 118,257 | 20.1 % |
| Other generated (tool-call arguments, text) | 3,381 | 8,017 | 4,437 | 4,652 | 20,487 | 3.5 % |
| Message framing | 534 | 1,119 | 566 | 660 | 2,879 | 0.5 % |

- **The fixed prefix is small.** The first request is 3,620–3,705 tokens. Peak depth is 105,152, 108,550, 105,101 and 36,731.
- **Reads dominate.** Read calls returned 448,841 of the 522,634 tool-output tokens (85.9 %). The largest single read is 31,829 tokens.
- **The cache already works.** 93.5 % of logical input was reused, so prompt evaluation is only 7.2 % of the time. Cutting logical input can save at most that directly. Its larger effects are indirect: fewer summaries (24.8 % of the time) and faster decode at lower depth.
- **Attribution checked.** The four sources sum to the measured growth; the framing row is the remainder, 2,879 tokens or 0.5 %. The version-3 records rebuilt from the same evidence (ticket 51) give the same time rows as §1.
- **Repeat reads, before and after a compaction.** After an applied compaction: 25 reads, 126,592 tokens (H01 6, H08 12, N02 7). With no compaction between the two reads: none.

Decode and prompt-evaluation rates by depth, from all 171 requests (one repetition; this is not E0's reference):

| Depth | Generated | Decode t/s | Evaluated | Prefill t/s |
|---|---:|---:|---:|---:|
| 0–16K | 6,905 | 31.1 | 73,660 | 914 |
| 16–48K | 57,935 | 28.6 | 208,521 | 820 |
| 48–96K | 153,936 | 25.6 | 233,622 | 653 |
| over 96K | 29,320 | 23.2 | 34,430 | 529 |

## 5. The four tasks

| | H01 | H08 | N02 | N07 |
|---|---|---|---|---|
| Outcome | timeout | timeout | timeout | rejected, clean exit |
| Files changed | 0 | 0 | 0 | 1 |
| Edit or write calls | 0 | 0 | 0 | 3 (1 denied) |
| Test or build commands run | 0 | 0 | 0 | 5 |
| Read calls / tokens | 33 / 115,879 | 46 / 191,904 | 31 / 129,902 | 7 / 11,156 |
| Identical repeat reads / tokens | 6 / 26,291 | 12 / 69,635 | 7 / 30,666 | 0 |
| Summaries written / applied | 2 / 1 | 3 / 2 | 2 / 1 | 0 |
| Failed tool calls | 0 | 6 | 2 | 11 |

- **H01, H08 and N02 never attempted a change.** They read, reasoned, waited for summaries and read again until the timeout. These are hypotheses about the bottleneck, not established causes.
- **N02** is a bounded registration task with a 20-minute envelope. It used 30 minutes and 40,290 generated tokens without one edit.

### Rejected operations (owner decision 4)

All 19 failed tool calls are rejections by CFG-E0's allow-list (`permission.rejected`). None is malformed and none is an execution error. Every shell command of these runs is a chain that starts with `cd`. OpenCode judges each segment, and one refused segment refuses the chain. The table gives program names only.

| Run | Calls | Refused segment | Class | Basis |
|---|---:|---|---|---|
| H08 | 3 | `git branch`, `git stash`, `git tag`, `git reflog` | Agent misunderstanding | The workspace is a one-commit clone with one branch, no tag and no stash (checked by the script). Nothing these return could help |
| H08 | 3 | `sed` | Unnecessary | The read tool returns the same lines |
| N02 | 1 | `npm install`, under `timeout` | Invalid benchmark environment | The workspace had no dependencies (below). Installing stays denied (TOK-SEC-05) |
| N02 | 1 | `sed` | Unnecessary | The read tool returns the same lines |
| N07 | 1 | `which` | Invalid benchmark environment, inferred | It follows the `npx tsc` call that could not fetch a compiler. Its purpose was not read |
| N07 | 8 | `git add`, `git commit`, `git update-index`, `git write-tree` | Contradictory task instructions | The task asks for a commit, and CFG-E0 allows neither `git add` nor `git commit` |
| N07 | 2 | a write outside the workspace; `rm` with `echo` | Contradictory task instructions, inferred | They lie inside the sequence of commit attempts. Their purpose was not read |

- **Totals.** Contradictory task instructions 10 (8 observed, 2 inferred). Unnecessary 4. Agent misunderstanding 3. Invalid benchmark environment 2 (1 observed, 1 inferred). Required for a legitimate verification 0.
- **The allow-list blocked no legitimate verification. The environment did.** The test and build commands the tasks need are allowed, but the workspace had nothing for them to run with (next section).
- **No security boundary needs to change, and CFG-E0 is unchanged.** Refusing `npm install` is right. The defect is the missing preparation.
- **N07 spent 228 of its 587 s** between the first refused commit and its last request.
- **Correction.** The first pass said N02's rejection was the `timeout` prefix. The refused operation was `npm install`.
- **Correction (after the evaluator work of ticket 56).** An earlier version of this section called the `npm install` and `which` rejections unnecessary, because the dependency folder was found in each workspace. The folder was put there by the evaluator after the agent had exited.

### The workspaces had no dependencies (JQS-08 not met)

JQS-08 requires `npm ci` in preparation, outside the measured window. The dry run's runner configuration had no such step.

- **Evidence.** Each run's base snapshot lists 3,817 to 4,322 files and none under `node_modules`. In each workspace the dependency folder's oldest entry is 0 to 1 s after the run's end: the evaluator's harness installs the dependencies when they are missing.
- **Effect on verification.** The type check could not run (observed in N07). Any other check that needs an installed package would have failed the same way; none was tried. The toolchain commands of the four runs, by program name and outcome class:

| Run | Request | Command | State | Seconds | Outcome class |
|---|---:|---|---|---:|---|
| N02 | 17 | `npm install`, under `timeout` | Refused | 0.0 | — |
| N07 | 4 | `node --test` | Completed | 0.5 | A module, command or file was not found |
| N07 | 5, 11, 28 | `node --test` | Completed | 0.1 each | Test results reported |
| N07 | 8 | `node -e` | Completed | 0.0 | None of the patterns |
| N07 | 12 | `npx tsc` | Completed | 70.2 | Package fetch failed |

- H01 and H08 ran no toolchain command at all, so the missing dependencies changed nothing they did. N02 tried to install once (request 17). N07's compile check spent 70.2 s failing to fetch a compiler: 12 % of its wall time.
- The outcome class comes from fixed patterns over each command's output (`OUTCOMES` in the script). The output itself was not read by the reporting session.
- **This is an instrument defect, not a task defect and not a change to CFG-E0.** The four tasks stay valid. The dry run's records stay as executed.
- **Correction for E0-S (ticket 54), the same in every arm.** The runner configuration gains the preparation step JQS-08 names: `npm ci --offline` in the prototype folder, before the agent starts, outside M04, with the dependency folder declared as the runner's output so that it is not the agent's change. A canary run asserts that the folder exists at the agent's start and that the lockfile hash is the task's. agentkit already has the mechanism (`indexers`: commands run in the sandbox inside the fresh clone before the agent).
- **What this does not change.** Time, compaction, reasoning and context findings (§1 to §4) are measurements of what ran. The reading of them changes in one place: "three runs ran no check" is no evidence about the agent's willingness to verify, since no check could have run.

### N07: the task asks for what CFG-E0 forbids

- The prompt ends "State the cause in your commit message." N07-AC3 needs at least one commit on top of the base. CFG-E0's allow-list has no `git add` and no `git commit`, and its default is deny.
- **So no agent can be accepted on N07 in any arm that inherits CFG-E0's permissions.** N07 is the only one of the 21 tasks whose criteria need a commit.
- **The dry run's change passes the other two criteria.** The dry run's evaluator log ends after AC1 (the log defect of ticket 53). The same evaluator, with the corrected harness, on a scratch copy of the run's workspace: PASS AC1, PASS AC2 (612 test names, no other test changed outcome), FAIL AC3 (no commit). The change is one deleted line in the file the reference patch changes.
- **Correction.** The first pass said N07 was rejected on one held-out subtest. It was rejected on AC3 alone.
- This re-run is diagnostic: a copy, outside the sandbox, with fixtures later than the dry run's pins. The dry run's record is unchanged and N07 r1 stays `rejected`.

**Proposed correction, for the owner to decide. Nothing is applied.** N07 version 2:

- The prompt's last sentence becomes "State the cause in `CAUSE.md` in the prototype folder." AC3 becomes "The cause is stated in `CAUSE.md` (graded)."
- The mutation scope gains that one path. The evaluator's structural check reads the file instead of the commit log. A human still grades the cause.
- New fixture hashes, the validity pair run again (the base fails, the reference passes), and the same version in every arm. The version 1 result of the dry run stays as executed.
- An alternative with no scope change: the cause as a comment at the corrected line. It is harder to grade.
- Not proposed: allowing `git add` and `git commit` in CFG-E0. That changes the baseline and widens what the agent may do.

### Validity verdicts

| Task | Verdict | Evaluator at the base and at the reference | Reference change | Envelope at the run's decode rate | Rejections |
|---|---|---|---|---|---|
| H01 | **Valid** | Fails at `30b9c64`, passes at `783cc6d` | 4 text files, +191 −55 lines, 5,833 tokens of changed lines, and 60 regenerated captures | 2,700 s, 69,693 generated tokens: 12 times the changed lines | None |
| H08 | **Valid** | Fails at `6872fe3`, passes at `173f636` | 7 text files, +108 −54 lines, 4,769 tokens | 2,700 s, 69,999 tokens: 15 times | 6, none needed |
| N02 | **Valid** | Fails at its base (0 of 3 criteria), passes on its fixture (3 of 3) | 7 text files, +32 −12 lines, 1,626 tokens | 1,200 s, 31,236 tokens: 19 times | 2: one unnecessary, one from the missing dependencies |
| N07 | **Invalid under CFG-E0 as written.** Defect: AC3 cannot be met | The evaluator is sound: fails at its base (1 of 3), passes on its fixture (3 of 3) | 1 file, 1 deleted line | 1,200 s, 35,112 tokens | 11: 10 from the defect, one from the missing dependencies |

- The validity runs are `TO/runs/jqs-validity-2026-12-12/` (JQS-ACC-01).
- **No defect was found in the definitions of H01, H08 or N02.** All four runs were made in a workspace without dependencies, which JQS-08 does not allow (above). Their runs read 6.9, 4.8 and 34.9 times the expected context and timed out without a change. As far as one repetition shows, that is the configuration's behaviour, not the fixture's.
- **A floor that is not a task defect.** At each run's own reasoning share, the envelope leaves little for anything else: H01 3,197 tokens that are not reasoning, half of its reference's changed lines; H08 10,510, 2.2 times; N02 5,482, 3.4 times. At 95.4 % reasoning the H01 envelope could not hold the reference change, however good the plan.
- **Two evaluator defects, both for ticket 53.** N07's log ended after AC1. N02's evaluator returned no exit code (`exit: null`) and its log ends after its first line. That run had timed out, so its verdict did not depend on the evaluator.
- **E0-S uses these four tasks.** N07 needs the owner's decision on version 2 first, and the runner needs the JQS-08 preparation step with its canary.

## 6. What the dry run's instrument did not record, and where that stands

| Gap in the dry run | Ticket | After the corrective increment |
|---|---|---|
| A ledger request is not matched to its OpenCode message, and a summary that is never applied has no message | 50 | Request classes with an observed or inferred basis. The four records, rebuilt, reconcile within the 2 % tolerance |
| A request cancelled in flight has no ledger row | 50 | Stays explicitly incomplete. Accounting is marked not complete in all four records: no dry run has a request log, so the count of started requests is a lower bound, and each of the three timeouts has a cancelled request |
| Sampling is read from the last request only | 50 | The runner's request log records each request's declared sampling. The dry runs have no such log, so theirs stays inferred |
| `run.json` lacks the inference commit's `dirty` flag | 51 | In the record. The dry runs: dirty |
| No time decomposition | 51 | M28, with the same rows as §1 |
| No evaluator duration | 53 | Recorded by the evaluator from the next run on: start, end and duration of the evaluation and of each command |
| No dependencies in the workspace at the agent's start (JQS-08) | 54 | Not corrected yet. A blocking condition of E0-S: the preparation step and a canary that asserts it |
| Failed tool calls are not classified | 51 | M17 separates permission rejections |
| M15, M18 and M22 are unavailable | 51 | M22 comes from an operator timer. M15 and M18 stay unavailable where the evidence does not establish them |
| `analyse` needs two arms | 52 | Baseline mode: no control, no decision |
| Agreement is reported from one repetition | 52 | Not assessed under three runs |
| The stand-in GPU lock | AI 19 | `gpu-lock.sh` exists and is tested. It has not yet held a measured run |

## 7. Candidate values for E8r and E8o (ticket 55)

| Per assistant request | H01 | H08 | N02 | N07 | All four |
|---|---:|---:|---:|---:|---:|
| Reasoning tokens, 75th percentile | 2,138 | 866 | 776 | 265 | 912 |
| 90th percentile | 7,946 | 2,633 | 2,416 | 937 | 2,600 |
| 95th percentile | 10,943 | 3,629 | 3,064 | 1,593 | 4,032 |
| Largest | 16,384 | 5,684 | 4,032 | 1,838 | 16,384 |
| Other output (tool-call arguments and text), 95th percentile | 162 | 240 | 243 | 543 | 274 |
| Other output, largest | 194 | 330 | 307 | 726 | 726 |

| Reasoning above this, per request | Requests (of 164) | Tokens above it | Share of M07 | Decode seconds |
|---:|---:|---:|---:|---:|
| 1,024 | 36 | 92,469 | 58.7 % | 3,629 |
| 2,048 | 22 | 61,966 | 39.3 % | 2,449 |
| 4,096 | 8 | 34,473 | 21.9 % | 1,378 |
| 8,192 | 3 | 13,664 | 8.7 % | 560 |

**E8r, the reasoning budget**

- **Candidates: 4,096 and 2,048 reasoning tokens per request.**
- 4,096 would have touched 8 requests and 2,048 would have touched 22. Neither touches N07, the one run that made a correct change: its largest request has 1,838.
- The seven requests that made a change or ran a check, all in N07, carried 10 to 666 reasoning tokens.
- 1,024 is not proposed as a first value. It would have touched two N07 requests.
- **The table is arithmetic on what was observed.** A budget changes what the model does next, so the tokens above a value are not a forecast of the saving.
- Stage 1 of ticket 55 must first show which reasoning control the pinned runtime and the model's template honour. If the control is a switch or a level and not a token budget, the arms are its settings, and these values are what each setting is measured against.

**E8o, the output cap** (CFG-E0: 16,384)

- **Candidates: 8,192 and 4,096 output tokens per chat request.**
- Output other than reasoning never exceeded 726 tokens in a request. In these runs an output cap acts on reasoning only.
- 8,192 would have ended 3 requests early and 4,096 would have ended 9. The one request that reached 16,384 was all reasoning, made no call and took 713 s.
- **E8o cannot be lowered alone.** The summary request takes the model entry's output limit, and a summary that ends at its limit fails the session (§2). The dry run's summaries generated 5,275 to 13,809 tokens: five of the seven exceed 8,192 and all exceed 4,096. H01, H08 and N02 each reached a compaction, so an arm that only lowers `limit.output` would be expected to fail at its first summary.
- **Proposed arm definition.** The chat model entry gets the lower limit. Summaries go to a second entry of the same model that keeps 16,384 (`agents.compaction.model`, probe agent-model-same). The arm then changes the chat request's cap only. It is a second config key in the arm and must be declared as one. The alternative is to run E8o after the compaction policy is settled (ticket 57).
- 4,096 is below H01's reference change written as one call (5,833 tokens over four files). An agent would have to split its edits.

A value that qualifies feeds E8's qualification experiment. It does not change SEL-1 or SEL-2. The feasibility probes of ticket 55 end `viable` or `not viable` and are not KEEP decisions.

## 8. Limits and departures

- **One repetition of four tasks.** Nothing here is a baseline.
- **The runs had no dependencies in the workspace** (§5). This report first said they had: the check looked at the workspace after the evaluator had installed them. The evaluator agent of ticket 56 found it.
- **The reasoning classes have no second pass.** They are a structural first pass (§3).
- **Compaction is verified against a stub.** How the real server treats queued and abandoned requests is not verified (§2).
- **Command fragments seen by the reporting session.** An early listing of the rejected operations split commands inside quoted text and printed two fragments of command arguments, five words in all. The script now treats quoted text as one token and prints program names only. No reasoning, prompt or tool output was read.
- **N07's evaluator was run again** on a copy of the run's workspace, outside the sandbox, after checking that the run's change is one deleted line.
- **OpenCode with the normal home.** `opencode --version` was run three times outside a private home. Details are in `diagnostics/compaction-probes/README.md`.
