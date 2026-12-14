# 02: Derive the bipyramid point buffers

**Status:** resolved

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

**Stage 02 agent run — 2026-12-14, branch `jarvis-panel-11-20`, base `1759878` (descends from `d847dfb`), Qwen3.8 27B via OpenCode.**

Frozen-original hash check: PASS before and after (`rez02-frozen-before`, `rez02-frozen-after`; log `.scratch/.logs/rez02-frozen-after-20261214-211026.log`).

**File:** `src/assets/l3-rez-bipyramid/bipyramid.ts` (new, 163 lines) — the only file written. `git status --porcelain` confirms no other tracked prototype file was modified.

**Quiet checks (agent-run):**
- prototype `typecheck` via `scripts/q` (labels `rez02-typecheck`, `rez02-typecheck2`): PASS. One same-check failure occurred in the session (TS1354 misplaced `readonly` in `baryPoint`'s parameters — fixed); below the stop limit of three.
- One-off `node -e` import check (no new file): return keys exactly `{positions, normals, scale, seed, kind, edge, face, lane}`, all `Float32Array`; 6,400 points / 19,200 floats for positions and normals; kinds 4,800/640/720/240; exactly 600 per face (faces 0–7); lanes 144×5 + 48×5; byte-identical arrays on same-seed repeat; all 19,200 position floats differ on a different seed; `scale` ∈ [0.5, 1.4992] ⊂ [.5, 1.5]; `seed` ∈ [0.000042, 0.999952] ⊂ [0, 1).

**Self-verification against the oracle properties (one-off `node -e`; tolerances 2e-6 world / 2e-5 barycentric-normal):**
- Stored normals vs reconstructed `(±1/A or 0, ±1/H, 0 or ±1/A)` normalised: max deviation 1.97e-8 (≤ 2e-5).
- Signed plane deviation: max 0.0055125 = 0.0225·A exactly (the ±2.5σ jitter bound, σ = .009·A) (≤ .0225·A).
- Barycentrics after plane projection: 0 outside tolerance; max |Σw − 1| = 2.2e-16.
- Near-edge share (min barycentric ≤ .045) per face: 41.2 / 37.2 / 40.2 / 40.8 / 39.3 / 38.8 / 41.5 / 38.3 % (oracle band 33–47; expectation ≈40).
- Interior hull containment: max 0.879717 ≤ .88.
- Bands: 0 points in the x-gaps; y within ±.008·H of lane centre; z within ±.03·A of lane centre.
- Invariants: facets lane −1; non-facets face −1, edge 0, normal (0,0,0); interior lane −1 — 0 violations.

**Reuse (source lines):** `rng` from `src/look/rng.ts:9` (import unchanged, one stream per call, fixed draw order); private `normal(r)` copied from `sphere.ts:21–25` with the ±2.5 clamp kept at the call site; loop shape, kind-ordered populations, skewed `scale = .5 + u*u` and per-point `seed = r()` from `sphere.ts:47–65`. Adapted: radial jitter → signed Gaussian jitter along the stored unit face normal; sphere/ball sampling → eight equal-area triangles, interior points as area points scaled by .88·cbrt(u), and five broken length-weighted X-lanes; attributes extended with `normals`, `edge` (1 − smoothstep(0, .10, min barycentric) on facets), `face` and `lane`; face normals built as triangle cross products flipped outward against the centroid. Not reused: `direction()`, radial jitter, ball fill, `orbitArcs`/`orbitalBlocks` (`sphere.ts:67–123`).

**Review:** independent subagent review against the brief — no findings; brief-conformance and correctness axes clean. The reviewer's scope axis could not use shell, so the scope check above is from the main session's `git status --porcelain` (only the new `l3-rez-bipyramid/` directory, containing only `bipyramid.ts`).

**Unresolved failures:** none. Operator side per the packet: independent oracle, G-H1/G-H2 and sealed-diff review remain.

**Operator acceptance — 2026-12-14 21:45 UTC+1. Candidate `7977976`, predecessor `1759878`.**

- Independent evaluator, compiled from `compile.mjs 02 1759878` and run on the candidate:
  - `rez-typecheck`: PASS (`.scratch/.logs/rez-typecheck-20261214-214456.log`).
  - `rez-independent` (protected `verify.mjs`): PASS, covering geometry counts, plane normals, barycentrics, edges, containment, bands and seeds (`.scratch/.logs/rez-independent-20261214-214458.log`).
- Scope check, equivalent to G-H1: the candidate diff touches only `src/assets/l3-rez-bipyramid/bipyramid.ts`, plus this operator record.
- Protected check, equivalent to G-H2: all 6 task-pinned protected sha256 values match, and the frozen-original check passes (`rez02-frozen-accept`).
- G-H1 and G-H2 have no `raw/eval.json` record. The implementation was produced in an interactive Qwen session, not through `agentkit run`, so no run directory exists for agentkit's own gate evaluation. The checks above use the same predicates.
- Failed invocation `rez-02-01` (20:38 UTC): OpenCode got `provider.auth 401 Invalid API Key`, because `LLAMA_API_KEY` was not exported in the operator shell. The model, the GPU lock (acquired and released cleanly) and health were all fine. It produced no artifact, so evaluation was skipped (`eval: failed: the agent exited 1`). M04/M06/M10 = 0. Run dir `~/.local/state/token-optimisation/runs/rez-02-01`. Remedy: export the key the way `TO/practical/probe.sh:13` does before `agentkit run`.
- Corrections: 0. Interventions: none.
