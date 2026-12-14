# Practical optimisation sprint 1: results (2026-12-14)

**PRACTICAL FEASIBILITY, NOT FORMAL QUALIFICATION.** These are single runs at temperature 0.6, with no repetitions and no statistics. G-H5 (prototype regression) did not run on any run and is reported as `unavailable`. G-H11 (owner visual review) is unavailable where no review packet was produced. Nothing here is a KEEP.

Local machine time: 00:18 to 05:21, 5 h 02 min of the 6 h ceiling (`results/machine-time.log`). Cloud model: only the supervising Claude Code session; every run was local-only (Qwen3.8 27B, llama.cpp b13070, OpenCode 2.4.5, policy sandbox, loopback network). Raw lines: `results/probes.tsv`; `results/backfill.tsv` holds the two runs served by the transient unit, whose tokens come from its journal.

| Mechanism | Tested | Result | Time | Tokens (generated / input) | Acceptance | Decision |
|---|---|---|---|---|---|---|
| P0: corrections only (dependencies installed, N07 v2, AI GPU lock) | N07 | Accepted (dry run under E0: rejected) | 284 s | 7,268 / 322K | 3 of 3; G-H1, H2, H3, H4, H7 pass | Adopt (operational) |
| P0 | N02 | Timeout, no edit | 1,809 s | 30,350 / 1.30M | Fail | Baseline |
| P1: `tool_output` cap 250 lines / 12 KB | N02 | Timeout, no edit; the cap never fired (0 of 82 outputs) | 1,810 s | 34,783 / 2.74M | Fail | Untriggered at this setting (not a rejection of the mechanism) |
| P2: `compaction.background: false` | N02 | Timeout; edited 6 files; 0 summaries | 1,810 s | 39,895 / 2.86M | Fail; G-H2 scope | Keep (practical) |
| Reasoning budget 4,096 (server) | N02, N07 | Never reached (longest step ≈ 2.7K tokens) | 1,810 s; 362 s | 40,884 / 1.43M; 8,454 / 551K | Fail; 3 of 3 | Untriggered at this setting (not a rejection of the mechanism) |
| Native MTP (`--spec-type draft-mtp`) | N07, N02 | Decode 73.1 tokens/s against 30.4 (2.4×); 73–80 % of draft tokens accepted | 238 s; 1,626 s | 12,571 / 558K; 74,626 / 6.44M | 3 of 3; N02 G-H1 pass, G-H2 fail | Keep (practical) |
| Chisle, context-mode | — | Not installed (needs the TOK-SEC-05 admission review and owner approval) | — | — | — | Unverified |
| Graphify, symbol-aware retrieval | — | Not run in the window | — | — | — | Unverified |

## Jarvis Local Coding Profile v1 (`TO/profiles/JLCP1`)

The P2 agent (CFG-E0 plus background compaction off), the P0 runner corrections, and native MTP serving (`TO/practical/serve.sh --spec-type draft-mtp`). PF `pf-JLCP1-2026-12-14` passes. Human intervention (M22): 0 min on every run.

| Demonstration | Task | Outcome | Wall clock | Generated / input | Compaction | Acceptance |
|---|---|---|---|---|---|---|
| New standalone asset | N01 | **Accepted** | 1,922 s | 95,251 / 2.99M | 0 | G-H1, H2, H3, H4, H7 pass; G-H5 not run; G-H11 unavailable |
| Modify an existing asset | H01 | Original: rejected. **Amended practical verdict: accepted** (see below) | 2,806 s (clean exit) | 126,288 / 6.43M | 0 | Original: AC1–AC3 PASS, G-H1 pass; G-H2 and G-H7 fail on 6 protected `dist/*.html` files that the build regenerated. Amended: G-H1, H2, H3, H4, H7 pass; G-H5 not run; G-H11 unavailable |
| Register and integrate an asset | N02 | Timeout; rejected (unchanged) | 1,810 s | 78,071 / 4.73M | 0 | G-H1 pass; G-H2 fail: 6 edits out of scope (N03's `meta/compose.ts`, `standins.ts`; the check-21 scripts) |

## Findings

- **MTP is the measured gain:** 2.4 times the decode rate, with N07 still accepted.
- **Background compaction off:** none of the four JLCP1 or P2 runs wrote a summary. Under P0 and P1, each N02 run wrote 1 to 2, and the reasoning-budget run spent 523 s on them.
- **The tool-output cap and the 4,096 reasoning budget never fired** on these tasks. N02's cost is many medium-length reasoning steps, not single long ones.
- **The remaining rejections are G-H2, not capability.** (a) Rebuilt `dist/` outputs count as protected-file mutations when the agent runs the build. Owner decision: should evaluation ignore build outputs that a check regenerates, or should the prompt forbid builds? (b) On N02 the agent drifts into N03's integration work. Neither is corrected here; both are recorded.
- **Evaluator fix found and applied:** N07's AC2 parked added files with `rename` across filesystems (EXDEV in the sandbox), fixed in fixtures `489a837`. `p-P0-N07-r2` was re-evaluated; the earlier eval record is kept.

## Deferred (formal programme, unchanged)

G-H5 on every run; G-H5 qualification of H08 (reference, base), H01 and N02; gates inside the sandbox; repetitions and statistics; E0-S; Chisle and context-mode admission; reasoning budget at 1,024; the n-gram speculative types.

## Owner review (2026-12-14) and sprint closure

**JLCP1 is accepted as a practical feasibility milestone.** It is not a formal qualification: G-H5 and every other unavailable gate stay unavailable.

**The G-H2 generated-artifact correction.** An authorised build may regenerate protected build outputs; `dist/` is not excluded.
- Gate checks version 2 adds `generated_outputs`. A changed file under a protected glob that also matches `.scratch/jarvis-network-panel-design/prototype/dist/*.html` is permitted only if a sandboxed rebuild reproduces it byte for byte from the candidate's source. The rebuild is `fixtures/gates/rebuild-dist.mjs` (fixtures `c50f842`).
- The evaluator removes each such file before the rebuild. A file that is not written back identically is restored and stays a violation.
- Files pinned by sha256, deletions and out-of-scope source edits are never excused.

**H01, re-evaluated with no model run.** On a host copy, the six pages were built twice from the recorded candidate source. Both builds were identical to each other and to the workspace. The sandboxed re-evaluation reproduced all six and found the same 10 changed files. Evidence: `results/h01-amended/`.
- Original verdict, kept as `raw/eval.json`: rejected.
- Amended practical verdict, recorded separately in `raw/eval.amended-practical.json` and `jlcp1-H01-r1.eval.amended-practical.log`: **accepted**. G-H1, H2, H3, H4 and H7 pass; G-H5 not run; G-H11 unavailable.
- Caveat: four of the six pages in the workspace (l4-cluster-cartouche, l5-cluster-icon, meta, meta.approve-test) were last written by the first evaluation's own checks after the agent exited, so the agent's own bytes for them are not preserved. The verification shows that the candidate source builds each page deterministically.

**N02 is unchanged:** rejected, with a timeout and scope violations, and its mutation scope is not widened. It shows implementation capability (G-H1 pass). It is kept as a representative workload for Profiles F, G and H and will not be repeated with minor native configuration changes.

**JLCP1 disposition (provisional):**

| Retained | Where | Canonical tickets | Rollback |
|---|---|---|---|
| Native MTP speculative decoding | `TO/practical/serve.sh --spec-type draft-mtp` (runtime drop-in on `llama-qwen38`) | AI 12, AI 13 (E9a); readiness review K-1 | `TO/practical/serve.sh --reset` (stock serving) |
| Background compaction off | `TO/profiles/JLCP1/home/.config/opencode/opencode.json` `compaction.background: false` | 57 (E8b) | Remove the `compaction` key, or use CFG-P0 |
| Host-RAM prompt cache | Inherited from the AI serving profile (`CACHE_RAM_MIB=32768`, `--cache-ram`) and not changed by token work | AI 08 (Scenario A) | Per run: `TO/practical/serve.sh --spec-type draft-mtp --cache-ram 0`; the AI profile is never edited from here |
| P0 operational corrections | `TO/profiles/JLCP1/runner.json`: `deps` indexer, AI GPU lock, `gate_checks`; N07 version 2 | 49, 56, AI 19 | Use CFG-E0's runner |

Untriggered at the tested settings, not rejected: the tool-output cap (250 lines / 12 KB; ticket 23, E1b) and the 4,096 reasoning budget (ticket 55, E8r).

**Closure.** The sprint closes at the recorded 5 h 02 min of local machine time (the H01 re-evaluation took 1 min 46 s of CPU and no model). There is no paid overage. Sprint 2 is not started; it will address tickets 24–26 with JLCP1 as its practical control.

