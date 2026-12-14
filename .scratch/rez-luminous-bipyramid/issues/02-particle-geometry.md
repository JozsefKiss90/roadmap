# 02: Derive the bipyramid point buffers

**Status:** ready-for-agent

**Blocked by:** 01

**What to build:** Pure deterministic geometry: one sampler module. Executor: Qwen3.8 27B via JLCP1. Executable brief: [02.brief.md](02.brief.md) (compiled verbatim into the task prompt).

## Ticket card

| | |
|---|---|
| Reuse | `look/rng.ts:9` `rng` (import), sphere typed-buffer layout `sphere.ts:8–19`, clamped Box–Muller `sphere.ts:21–25` (private copy), loop, scale and seed pattern `sphere.ts:47–65` |
| Transform | Sphere/ball → 8 equal-area facets + scaled interior + 5 X lanes; radial → face-normal clamped jitter; add `normals`/`edge`/`face`/`lane` |
| Preserve | Byte determinism per seed; kind order and counts 4,800/640/720/240; 600 per face; `scale ∈ [.5,1.5]`, `seed ∈ [0,1)`; static symmetric positions; no three/DOM import |
| Context | Spec § Geometry, packet source map, excerpts `sphere.ts:1–65`, `rng.ts:1–45`; nothing else |
| Files | Write `src/assets/l3-rez-bipyramid/bipyramid.ts` only; everything else read-only |
| Checks | Agent: quiet `typecheck`. Independent (operator, protected `verify.mjs`): `typecheck`, geometry oracle (fixed-seed repeat + alternate seed), G-H1, G-H2 |
| Timebox | 1,200 s runner; 8k generated; 120k logical input target; stop on clean pass, 3 identical failures or any out-of-scope need |

## Acceptance

- [ ] Fixed square-bipyramid hull, sampled facets, bounded face-normal jitter and weighted particle edges.
- [ ] Contained volume points and five broken directional lanes.
- [ ] All typed arrays are deterministic, complete and valid; scoped CPU evaluation passes.

## Operator procedure

Follow [packet § Run and evaluate](../packet.md#run-and-evaluate-operator-one-session-per-ticket) with `stage=02`, one session per ticket and the existing JLCP1 Qwen3.8 27B profile, queue and GPU lease. No new harness, catalogue entries or Sprint 2 work.

1. **Before:** clean committed base containing the accepted predecessor (01 resolved; base descends from `d847dfb`). Run the frozen-original hash check and record the base and receipts under `## Comments`.
2. **Compile and validate:** `node "$E/compile.mjs" 02 "$base" > "$task"`, then `agentkit validate task`. The compiler refuses reference drift (L3.4 sources, the sphere look, `original-prototype.sha256`).
3. **Run** one isolated JLCP1 workspace, then `agentkit eval`, `collect capture` and `collect rebuild`.
4. **Accept** only on G-H1 and G-H2 passing in `raw/eval.json`, with the embedded evaluator commands all passing. Review the sealed source diff before taking the patch, then commit it on the working branch with its predecessor recorded, and run `graphify update .`. Run the frozen check again afterwards.
5. **Record** the packet's per-attempt row (stage, base, candidate, run id, times, M04/M06/M10, first-edit seconds, G-H1/G-H2, reuse inventory, interventions, corrections).

**Attempts:** one initial attempt plus at most one explicitly diagnosed corrective attempt. On a missing, timed-out or failed evaluation, a scope departure or a protected drift: stop, record the failing predicate, files, change tried and checkpoint, and do not widen permissions.

## Comments
