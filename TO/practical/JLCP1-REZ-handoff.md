# JLCP1 handoff: getting Qwen3.8 27B through a multi-ticket task

2026-12-15 · REZ luminous bipyramid · `jarvis-panel-11-20` · practical evidence, not qualification

**Start with the configuration Qwen actually received, then measure how much it reads before writing.** Qwen delivered a correct sampler interactively. The automated path accepted no implementation ticket. Three renderer runs used **84 min 16 s** of runner time without delivering a candidate. The project overrode the profile's context and compaction settings. Separately, cumulative prompt usage exceeded the renderer's input target by request 12 in every run, before the first reported compaction. Fixing either problem alone is insufficient evidence of autonomy.

The owner suspended JLCP1/Agentkit execution and switched to direct implementation. This report is retrospective. No run was restarted or profile changed for it.

## What Qwen did and did not deliver

| Stage | Attribution and outcome |
|---|---|
| 01 Reference baseline | Preparation and reference analysis by the cloud agent. No Qwen attempt. |
| 02 Geometry | **Interactive Qwen success** from `1759878` → `7977976`, accepted at `57b5043`. One 163-line file, deterministic 6,400-point sampler. Qwen fixed a TypeScript `readonly` error, checked counts, normals, containment and repeatability. Independent evaluator passed; operator verified scope, six protected hashes and frozen original. No Agentkit gate receipt or comparable interactive token total. Separate `rez-02-01` runner invocation failed authentication before generation. |
| 03 Renderer | First GPU admission refused because Firefox was running; exclude that from model attempts. Three subsequent model runs, zero candidates, no evaluator verdict. First two failed during compaction; third timed out after an owner-authorised profile change. Direct implementation `abd7a86` produced the renderer. No basis to grade Qwen's shader correctness. |
| 04 Visual review | Direct refinement `7a3676d`; owner approval recorded at `6a52d50`. Qwen did not attempt it. |
| 05 Integration | Direct `05db0df`; later owner requests moved pyramids to the rim (`9a33522`) and reduced size by 35% (`fc21a13`). These are **not** Qwen results or part of the original replay target. |

Earlier [practical results](RESULTS.md) show capability on standalone N01 and amended H01, but N02 timed out with six out-of-scope edits. Preserve scope checks as well as token limits. The REZ case does not establish a model-wide failure rate or a speed comparison with direct implementation.

## Renderer cost and failure sequence

2026-12-14 UTC. Per-attempt targets: **2,700 s hard timeout, 16,000 generated and 300,000 logical input soft stops**. Context capacity is per request; logical input accumulates across requests, including reused prefixes.

| Run suffix / base | Runner M04 (s) | Requests | Prompt / completion tokens | First request over input / output target | Outcome |
|---|---:|---:|---:|---:|---|
| `03-01` / `57b5043` | 847.706 | 11 | 353,337 / 20,876 | 10 / 11 | Ten read/search steps, no edit. Summary consumed 16,384 tokens in 632 s, hit output cap. |
| `03-02` / `daab8df` | 1,498.386 | 32 | 1,027,023 / 37,681 | 12 / 18 | First summary completed (10,081 tokens); 14 more steps rereading without writing; second summary hit 16,384. |
| `03-03` / `b728538` | 2,710.335 | 40 | ≥1,262,043 / ≥61,166 | 12 / 19 | Profile set auto off, effective auto still on. Compacted around 46.5k; timeout, no candidate. One request lacks usage. |

**Total:** 5,056.427 s, ≥2,642,403 prompt and ≥119,723 completion tokens. On the first run the summary alone used 78% of completion tokens and 75% of wall time. On the second, the two summaries used 70% of completion tokens. Do not attribute every long response in the third run to compaction without event evidence. No successful first implementation edit is evidenced; do not record zero seconds.

**How to audit:** in the local run store, `rez-03-0{1,2,3}/raw/runner.json` → `measurements.M04.value`; sum `response.prompt_tokens` and `response.completion_tokens` in `raw/requests.jsonl` in file order, counting missing usage separately. Threshold columns are the first 1-based cumulative sums strictly over target. These are reconstructed request totals, not certified M10/M06 or billed uncached tokens. For `03-01`, 49,812 input + 303,525 cache reads reconciles to 353,337; do not add cache again. The failed renderer runs lacked final `run.json` receipts. Do not copy raw prompts, credentials or environment dumps into reports.

## Diagnosis and first changes to test

1. **Verify the merged configuration inside the prepared checkout.** Since `e8acf93`, [project config](../../.opencode/opencode.jsonc) specifies 73,728 context, auto on, 35% buffer and 8,000 kept tokens. Threshold ≈47,923, consistent with observed 45–49k. Earlier bases lacked this file. The intended profile had 131,072 context and historically compacted near 111k. `b728538` disabled auto in the profile, but workspace `opencode debug config` still showed project values. This supersedes the earlier “60k overestimate” theory in [DEVIATIONS](../profiles/JLCP1/DEVIATIONS.md). Background off does not disable synchronous compaction.
2. **Fail before generation on drift.** From the same working directory, binary, user environment and profile as the agent, compare only allowlisted effective fields: model, context, output cap, compaction, instructions and permissions. Record a redacted fingerprint and base SHA. Test project isolation in a separate revision; `OPENCODE_DISABLE_PROJECT_CONFIG=1` was proposed, **not validated**. Verify what it suppresses on the pinned version and explicitly restore required repo instructions, tools and scope controls. Preserve interactive repo settings. Reconcile the temporary REZ-only `auto:false` and preflight pin before defining a new baseline. Never rely on auto-off without a context guard.
3. **Make admission deterministic.** Validate authenticated access through the actual provider path without logging secrets; health alone missed the 401. Check GPU availability before starting the timer. Queue browser work separately after model release. Give each admission a unique ID, distinguishing blocked launches from inference failures.
4. **Bound work before first edit.** Provide a small ordered source map with line ranges and one explicit first deliverable. For 03, start with the sealed sampler interface, sphere factory lifecycle and look schema; retrieve only the palette insertion neighbourhood. Record path/range/content hashes to suppress unchanged rereads. Trial a checkpoint at six read-only calls or 50% cumulative input, whichever comes first: produce a scoped implementation step or a concrete missing dependency. Do not reward empty edits. A per-output cap alone missed all 82 outputs in the earlier P1 trial.
5. **Account outside the model.** After each response, charge cumulative prompt and generated usage including summaries. Before sending the next request, reserve space for its prompt, output and verification. Stop or checkpoint before exceeding the remaining budget. Track tool bytes, repeated ranges, first substantive diff, peak context, compaction count/time/tokens and evaluator time separately. Persist a bounded machine-readable checkpoint: base, allowed paths, changed files, checks, unresolved predicate and next action. Resume from verified workspace state, not a long generated transcript.

## Proposed replay and completion criteria

When execution is authorised, use isolated historical workspaces, not current HEAD (it contains the solution). Keep model, serving settings, brief, protected hashes and evaluator fixed. Use existing failures as baseline. First replay **03 from `57b5043`** with verified configuration isolation only; then add the read/checkpoint policy as a separate variable. Record each variant and stop on a repeated failure rather than retrying the same configuration. If isolating configuration also changes instructions, report that confound.

Then test a fresh **02 → 03 → 04 → 05** chain from `1759878`. Start a fresh session per ticket; pass only accepted commit, sealed hashes, concise decisions and check receipts. The controller must compile the next task from the actual accepted predecessor, evaluate independently, reject out-of-scope changes, commit only the reviewed delta and resume idempotently. Follow the [packet](../../.scratch/rez-luminous-bipyramid/packet.md) and [stage budgets](../../.scratch/rez-luminous-bipyramid/mutation.json). Allow at most one diagnosed correction per failed stage. No automatic widening of write paths or changing acceptance checks.

**Success:** every required implementation stage produces an accepted artifact within budget, with G-H1/G-H2 receipts, stage oracle and frozen checks, zero operator repairs, prompts, manual commits or relaunches. Report first-pass and corrected success separately. Ticket 04 is an intentional owner decision: pause durably and resume automatically only on approval bound to the exact candidate and captures. Never reuse approval for different bytes. For a genuinely unattended benchmark, choose a comparable chain with no human decision gate. Repeat on a second unseen task before claiming generalisation.

Primary records: [02 acceptance](../../.scratch/rez-luminous-bipyramid/issues/02-particle-geometry.md), [03 attempt log](../../.scratch/rez-luminous-bipyramid/issues/03-particle-rendering.md), [JLCP1 profile](../profiles/JLCP1/README.md), [task compiler](../../.scratch/rez-luminous-bipyramid/compile.mjs).
