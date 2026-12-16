# JLCP1.1 — Jarvis Local Coding Profile

**Draft · 2026-12-16 · practical experiment · execution suspended**

JLCP1.1 must turn a bounded ticket into an independently accepted patch or stop with a specific, recoverable reason. The controller owns admission, budgets, verification and progression. Qwen owns the scoped implementation. Only the owner can approve visual work.

This specification does not authorise a run, change interactive settings or qualify a formal arm. Preserve [JLCP1](../profiles/JLCP1/README.md) and its historical receipts. Create a versioned child profile under `TO/profiles/JLCP1.1/` when implementing.

## 1. Evidence and design decisions

The [REZ handoff](JLCP1-REZ-handoff.md) records one accepted interactive sampler and three automated renderer attempts without a candidate. The renderer consumed 5,056.427 runner seconds. No evaluator saw a renderer, so shader correctness remains unknown.

| Renderer attempt | Logical input after six requests | First request reaching 150,000 | First request exceeding 300,000 |
|---|---:|---:|---:|
| 03-01 | 150,435 | 6 | 10 |
| 03-02 | 128,668 | 7 | 12 |
| 03-03 | 128,623 | 7 | 12 |

These are reconstructed request totals, not tool-call counts. One response in 03-03 lacks usage. The 50% checkpoint addresses repeated prompt cost even when the context fits.

On OpenCode 2.4.5 a disposable `debug config --standalone` fixture showed that `OPENCODE_DISABLE_PROJECT_CONFIG=1` removed the [project document](../../.opencode/opencode.jsonc) and directory from discovery. Without isolation the project supplied 73,728 context, auto on, 35% buffer and 8,000 kept tokens (nominal threshold 47,923). The fixture did not establish sandbox behaviour, active instructions or tool access. The earlier 60k estimation-error explanation is superseded.

The model, server, serving profile and three host tools matched the parent manifest by hash. `README.md`, `DEVIATIONS.md`, `home/.config/opencode/opencode.json` and `runner.json` did not. The REZ preflight was from a previous boot. Do not copy its admission or infer active MTP from a file hash.

## 2. Fixed baseline and admission

**P1 — Reproducible child.** Record parent revision, actual source hashes, intentional differences, child manifest, policy, compiler, evaluator and controller hashes. Reconcile all four discrepancies. Make auto-off an explicit child decision; remove the temporary REZ preflight reference from the child. Generate a fresh same-boot preflight for each distinct profile/policy combination. Reject unexplained drift.

| Pin | Required value |
|---|---|
| Model / provider ID | `local-qwen38/qwen38-27b` / upstream `local-qwen38` |
| Weights / runtime | Qwen3.8 27B UD-Q4_K_M / llama.cpp b13070 |
| Serving | Native `draft-mtp`, host-RAM prompt cache, single model lease |
| Client | OpenCode 2.4.5, private home and XDG stores, standalone, archived JSON, fixed title |
| Sampling | temperature 0.6, top_p 0.95, top_k 20, min_p 0, seed 1234 |
| Context / output ceiling | 131,072 / 16,384 per request, subject to tighter limits below |
| Compaction | `auto: false`, `background: false`; no generated summaries for recovery |

**P2 — Effective workspace check.** Set the isolation flag inside the child sandbox for both diagnosis and execution. After cloning, stripping and preparing dependencies, before the first task request:

1. Use the same binary, working directory, private home, environment, policy and network path as the agent. Compare the discovered config sources **and** effective values with P1. `debug config` returns a list of sources; reading its first document alone is insufficient.
2. Verify required repository instructions, ticket brief, available tools and ordered permission rules. Explicitly supply required instructions if discovery suppresses them. Test bounded `graphify query`, range reads and the exact `scripts/q` typecheck invocation. Use constrained wrappers where needed. Reject missing tools, unexpected plugins, broader shell permissions or access outside the sandbox. Never enable blanket shell access.
3. Store the base SHA, relative source identities and a canonical fingerprint of allowlisted non-secret fields. Compare actual provider model, sampling and output limit at dispatch. On mismatch or unverifiable settings, block before forwarding. Never persist raw config dumps, prompts, headers, keys or environment values.

**P3 — Launch.** Allocate a unique admission ID before any checks. Validate preflight, acquire GPU exclusivity, verify browser exclusion, service health, active server flags and model identity. Require a nonempty credential passed by name and an authenticated, minimal canary through the agent's provider route. Record canary cost separately; isolate its session and establish the declared cache condition afterwards. Health alone cannot pass admission. Release leases on every exit. Run browser captures only after model release.

Classify blocked starts separately from model attempts. Start M04 at agent launch; separately record setup, canary, evaluator, capture, cleanup and total elapsed time. Preserve existing runner outcome semantics and add a correlated reason record for blocked or interrupted work.

## 3. Controller-enforced limits

**B1 — Source of truth.** Compile from [mutation.json](../../.scratch/rez-luminous-bipyramid/mutation.json). For JLCP1.1 the historical token targets become enforced ceilings. Reject packet/manifest disagreement. A correction or resumed session inherits the remaining stage allowance; no reset.

| Stage | Runner seconds | Generated | Logical input | First-edit input checkpoint |
|---|---:|---:|---:|---:|
| 02 Geometry | 1,200 | 8,000 | 120,000 | 60,000 |
| 03 Renderer | 2,700 | 16,000 | 300,000 | 150,000 |
| 04 Visual refinement | 1,200 | 6,000 | 90,000 | 45,000 |
| 05 Integration | 1,200 | 8,000 | 120,000 | 60,000 |

**B2 — Gate before forwarding.** The current [request logger](../../agentkit/src/run/request-log.ts) is passive. Add a separate admission point before upstream dispatch. Serialize stage requests, including retries and subagents, or reject unsupported concurrency. Do not depend on log polling or model self-report.

- Count the complete rendered request, including tools and template overhead, using the serving tokenizer or a validated conservative upper bound `P`. Block if neither is available.
- Let `I`, `G` and `T` be remaining input, generation and runner seconds. Pin verification reserves `Ri`, `Rg`, `Rt` in the variant manifest before replay, justified by a measured quiet-check fixture. Release them only for the designated verification phase. Independent evaluation has its own declared time allowance.
- Require `P <= I - Ri` and `T > Rt`. Cap generation at `min(requested or 16384, 16384, G - Rg, 131072 - P, 80000 - P)`. A nonpositive result checkpoints without dispatch. Enforce the cap upstream and the time limit externally. The 80,000-token active-context guard is a trial value, not a measured optimum.
- Reserve before send. Reconcile each completed response against authoritative `prompt_tokens` and `completion_tokens`, including cached prefixes once, reasoning and summaries without double counting. Count any unexpected summary, then stop for configuration drift. On missing usage, interrupted streams or inconsistent bounds, retain the reservation and stop pending reconciliation. Never treat missing usage as zero.

**B3 — Progress.** Before the first substantive edit, checkpoint after six read-only tool calls or 50% cumulative logical input, whichever comes first. Count calls individually, including batched reads, searches and read-only shell commands. Evaluate after each tool result and response. Once triggered, permit only a bounded scoped implementation action or a precise blocker; refuse further exploration. If enforcement is unavailable, stop. A comment, formatting change, empty file or placeholder does not satisfy the checkpoint. Record first substantive diff time and path, or `null` when absent.

## 4. Packet and recovery

**W1 — Smaller working set.** [compile.mjs](../../.scratch/rez-luminous-bipyramid/compile.mjs) already embeds excerpts. Replace overlapping material with one ordered source map and a stage-specific brief. Bind every excerpt to the accepted base or a declared immutable reference. Index supplied and fetched ranges by path, line interval and content hash. Return only missing or changed ranges; record suppressed rereads and tool bytes. Never omit acceptance predicates.

For 03, provide the sealed sampler interface, sphere factory lifecycle and look contract first. First deliverable: a real `factory.ts` implementation consuming the sampler and establishing the geometry/lifecycle contract. Then complete shaders, look and metadata, retrieve only palette insertion neighbourhoods, add the three roles and typecheck. Preserve `bipyramid.ts` byte-for-byte. The four allowed paths, seals and independent checks come from the packet, never from the model.

**W2 — Durable checkpoint.** Atomically persist a versioned record outside the agent workspace (maximum 8 KiB, excluding referenced evidence). Include chain/stage/attempt IDs, base, variant fingerprint, allowed paths, protected hashes, candidate tree or patch digest and location, remaining budgets, last settled request, progress counters, check receipts, unresolved predicate and next action. No transcript. On resume, verify all bindings and reconstruct the actual workspace before a fresh session. Refuse stale state, duplicate dispatch or unaccounted usage.

**W3 — Advancement.** One fresh session per ticket. Evaluate independently against the [packet](../../.scratch/rez-luminous-bipyramid/packet.md), stage oracle, G-H1/G-H2, typecheck and frozen-original checks. Reject scope drift or missing receipts. Only the controller commits the reviewed delta once, then compiles the next ticket from that accepted commit. Pass forward only sealed hashes, concise decisions and receipts. Permit at most one diagnosed correction per stage within budget. Stop on repeated failure; never widen scope or weaken checks.

Stage 04 transitions to `awaiting_owner` after verified captures. Persist the candidate commit, sealed content and capture-set digest. Resume automatically only on explicit owner approval matching all three. Changed bytes invalidate approval. Rejection requires a recorded diagnosis and remaining correction allowance. Waiting consumes no inference lease or runner seconds.

## 5. Acceptance and replay

Before any model replay, demonstrate these cases with isolated fixtures and a stub provider:

| Case | Required observation |
|---|---|
| Project conflict, isolation on/off | Detect override without isolation; with isolation verify P1, instructions, allowed checks and denied operations |
| Stale boot, changed policy, missing key, 401, browser busy, missing MTP | Distinct blocked admissions; no task generation or leaked lease |
| Six reads, batched reads, half-input threshold, cosmetic edit | No seventh exploratory call; cosmetic changes cannot unlock exploration |
| Exact limit, one token over, 16,384 requested with 16,000 left | Enforced cap or refused request; no overspend or lost verification reserve |
| Cache hit, interrupted stream, duplicate retry, missing usage | No double charging, free retry or silent continuation |
| Crash before/after commit, scope drift, changed capture | Idempotent restart, invalid candidate rejected, stale approval refused |

**After owner authorisation only:** use historical isolated workspaces, never current HEAD. Keep serving, sampling, cache mode, evaluator, hashes and stage budgets fixed. Apply mandatory admission and budget guards to every new variant; disclose these differences from historical runs.

1. **A — 03 at `57b5043`:** isolated configuration with original brief and excerpts. Record any instruction or permission changes as confounds.
2. **B — same base:** add B3 only. Compare against A.
3. **C — same base:** add W1 only relative to B. Freeze the selected variant before testing the chain.
4. **D — `1759878`:** fresh 02 → 03 → 04 → 05 chain, including durable approval pause.
5. **E — unseen comparable chain:** repeat before claiming generalisation. Use a chain without owner decisions for an unattended claim.

Report per attempt: admission result, fingerprint, request and read counts, repeated ranges, tool bytes, first substantive diff, peak context, input/generated totals and missing usage, compaction count/time/tokens, M04, evaluator time, verdict and receipts. Report first-pass and corrected outcomes separately.

**Pass:** every required stage accepted within budget, protected hashes intact, complete receipts and zero operator repairs, prompts, commits or relaunches. The prescribed owner decision is the only human intervention. A bounded stop is a controller safety success, never an implementation pass. Report unavailable G-H5 explicitly. No formal qualification follows from a practical pass.

**Rollback:** stop dispatch, preserve evidence, release leases and remove the experimental serving override using the [existing reset procedure](../profiles/JLCP1/README.md#rollback). Keep child settings local to the runner. Require fresh admission before any subsequent launch.
