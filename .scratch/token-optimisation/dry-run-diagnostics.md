# Dry-run diagnostics (ticket 19 review, first pass)

Status: first pass, 2026-12-13. Diagnostic measurements from one repetition of four tasks. They are not qualified baseline results and decide nothing.

- **Source.** The raw evidence of `dry-run-{H01,H08,N02,N07}-E0-r1`: the ledger rows in `raw/capture.json`, the OpenCode run database and `raw/runner.json`. The committed records, `GATE.md` and `results.json` are unchanged.
- **Reproduce.** `python3 .scratch/token-optimisation/dry-run-diagnostics.py` (read-only, CPU only). It prints every number below and no prompt, reasoning or tool text.
- **Open parts.** The reasoning-function classification (§3) and the stub-endpoint confirmation of the compaction behaviour (§2) need more work. Ticket 49 (T-TOK-DIAG) owns them.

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
- **The server was busy for 97.8 % of the time.** Tool execution is under one second in H01, H08 and N02. Only N07 ran anything slow: one `npx tsc` call of 70.2 s.
- **Unattributed time is the request in flight at cancellation.** In the three timeouts the last ledger row ends 11.8 s, 68.5 s and 11.3 s before the timeout, and the server had been busy without a gap until then. That request has no ledger row, so its tokens are unknown (§6).
- **Overlaps.** Tool calls never overlap a server request. The one real overlap is queueing: six times OpenCode created the next assistant message while the single server slot was still writing a summary (34–239 s each), and a seventh was still queued when H08 timed out. The table counts those seconds once, as summary time.
- **Verification.** The held-out evaluator runs after the agent exits, outside M04. Its duration is not recorded. By the birth and change times of its log it took under one second in each run. Verification by the agent itself is in tool execution: none in H01, H08 or N02, and four `node --test` calls and one `tsc` call in N07.

## 2. Compaction summaries cost a quarter of the time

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
- **The three "missing" requests are summaries that were never applied.** This settles the reconciliation finding that `GATE.md` left open.
  - OpenCode writes the summary ahead of time (`compaction.background`, on by default) and applies it only when the conversation nears the limit. Its documentation says "A summary that is never used still costs tokens."
  - The database records a compaction only when it is applied: each compaction message is created at the moment the prompt collapses, and carries the token counts of the summary request that finished 8–24 minutes earlier.
  - Each unattributed request came after the last applied compaction, and the run ended before the conversation reached the limit again.
  - With these three requests classified, the residual is 0 generated tokens and 36, 65 and 34 input tokens.
- **A summary is stale when it is applied.** H01's summary was written at a depth of 60,042 and applied at 105,152. The next prompt was 9,241 tokens. The 45,000 tokens of work between the two points are in neither the summary nor the kept tail.
- **Every identical repeat read follows an applied compaction.** 25 read calls repeat an earlier call with the same path and range. They returned 126,592 tokens, 28.2 % of all read output. In all 25, a compaction was applied between the two reads.
- **"Background" is not background on one server slot.** The summary and the next model request queue on the same slot, so the agent waits for the whole summary. In all five cases where the summary took longer than 300 s, the next assistant message was created about 302 s after the summary began; in the two shorter cases it was created at the start. That suggests a 300 s client timeout and a retry. It is not verified.
- **Most summary output is not kept.** The four applied summaries generated 36,741 tokens and kept 9,093 (24.7 %). The rest is probably reasoning, which the database does not store for a compaction.

Not verified: the exact thresholds. Summaries were written at prompt depths of 56,675–64,179 and applied at 99,149–108,550. The documentation Context7 served is for the current release, not 2.4.5.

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
- **What the reasoning achieved.** H01, H08 and N02 changed no file and ran no test or build. All of their reasoning accompanied reading. N07 changed one file.

The function of the reasoning (necessary planning, productive diagnosis, repeated reasoning, redundant exploration, unsuccessful repair) is not classified here. That needs the reasoning text read against a rubric, which ticket 49 does. Nothing above shows that the reasoning was wasted.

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
- **All 19 failed tool calls are permission rejections by CFG-E0's allow-list.** None is malformed and none is an execution error. M17's "failed" count does not separate these.
  - H08: `git branch`, `git stash` and `git reflog` (3 calls, which the clone could not have answered anyway), `sed -n` (2) and a chained `grep` (1).
  - N02: `timeout 100 npm …` (the `timeout` prefix is not on the list) and `sed -n`.
  - N07: after its fix, nine attempts to `git add`, `git commit`, `git update-index` or `rm` a commit message, one chained `ls`, and one write outside the workspace.
- **N07** was rejected on one held-out subtest. About three of its ten minutes went to the denied commit attempts. The evaluator's log is cut short by the known `harness.mjs` `process.exit` issue (ticket 53).
- **N02** is a bounded registration task with a 20-minute envelope. It used 30 minutes and 40,290 generated tokens without one edit.

None of this shows that a task is invalid. The four stay in the screening suite unless ticket 49 finds otherwise.

## 6. What the instrument does not record

| Gap | Effect | Ticket |
|---|---|---|
| A ledger request is not matched to its OpenCode message, and a summary that is never applied has no message | Reconciliation is flagged with no class | 50 |
| A request cancelled in flight has no ledger row | Its tokens are unknown (11.8–68.5 s per timeout) | 50 |
| Sampling is read from the last request only | Earlier requests are assumed, not observed | 50 |
| `run.json` carries the inference commit but not its `dirty` flag (`capture.json` has it) | The record cannot show the tree was dirty | 51 |
| No time decomposition, no evaluator duration | §1 had to be rebuilt by hand | 51 |
| Failed tool calls are not classified | Permission rejections look like tool failures | 51 |
| M15, M18 and M22 are unavailable | No first-pass, repair or operator figures | 51 |
| `analyse` needs two arms | The placeholder control gives meaningless comparisons | 52 |
| Agreement is reported from one repetition | It is not reproducibility | 52 |
| The stand-in GPU lock | Temporary, pending INF-38 (AI ticket 19) | AI 19 |
