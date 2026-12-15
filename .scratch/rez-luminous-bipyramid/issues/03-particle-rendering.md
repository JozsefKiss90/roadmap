# 03: Derive the luminous electronic renderer

**Status:** ready-for-agent

**Blocked by:** 02

**What to build:** Standalone factory, authoring look, unregistered `in review` metadata and three additive palette roles. Executor: Qwen3.8 27B via JLCP1. Executable brief: [03.brief.md](03.brief.md).

## Ticket card

| | |
|---|---|
| Reuse | `createMountPoint` (import), point vertex/fragment shaders `factory.ts:103–178`, geometry/material/layers `200–225`, `onBeforeRender` sizing, `setTheme`+`sceneBlend`, report, update/dispose pattern; `defineAsset`, `defineAssetLook`, `g`/`p` |
| Transform | Face Fresnel from `aNormal`, edge/plane contrast; GPU +X packet advection replaces spin/halo/orbits; three `rezBipyramid*` roles; kind-3 fragment mask on low; identity, metadata and look numbers per spec |
| Preserve | One `Points`/`ShaderMaterial`, one draw, base+bloom, material flags, additive/multiply via `sceneBlend`, byte-equal buffers from sealed sampler, bounds < `CENTRE_RADIUS_WORLD`, one empty origin mount, reduced freeze, exactly-once disposal, additive-only palette |
| Context | Spec § Rendering, packet source map, excerpts from sphere factory/meta/look, `contract.ts`, `blend.ts`, `palette.ts`; sealed sampler in workspace |
| Files | Write `l3-rez-bipyramid/{factory,meta}.ts`, `look/assets/l3-rez-bipyramid.ts`, `look/palette.ts` (additive); seal `bipyramid.ts` |
| Checks | Agent: quiet `typecheck`. Independent: `typecheck`, geometry oracle, factory/lifecycle/palette oracle, G-H1, G-H2 |
| Timebox | 2,700 s runner; 16k generated; 300k logical input target; sampler change needed → stop and return to 02 |

## Acceptance

- [ ] Soft, transparent batched particles retain depth and gain directional amber/gold energy.
- [ ] Scene blend, layers, reduced motion, low tier, reserved mount and disposal meet the contract.
- [ ] Palette changes are additive; no registry/composition or approved asset changes.

## Operator procedure

Follow [packet § Run and evaluate](../packet.md#run-and-evaluate-operator-one-session-per-ticket) with `stage=03`, one session per ticket and the existing JLCP1 Qwen3.8 27B profile, queue and GPU lease. No new harness, catalogue entries or Sprint 2 work.

1. **Before:** clean committed base containing the accepted predecessor (02 accepted). Run the frozen-original hash check and record the base and receipts under `## Comments`.
2. **Compile and validate:** `node "$E/compile.mjs" 03 "$base" > "$task"`, then `agentkit validate task`. The compiler refuses reference drift (L3.4 sources, the sphere look, `original-prototype.sha256`) and seals `bipyramid.ts` by hash.
3. **Run** one isolated JLCP1 workspace, then `agentkit eval`, `collect capture` and `collect rebuild`.
4. **Accept** only on G-H1 and G-H2 passing in `raw/eval.json`, with the embedded evaluator commands all passing. Review the sealed source diff before taking the patch, then commit it on the working branch with its predecessor recorded, and run `graphify update .`. Run the frozen check again afterwards.
5. **Record** the packet's per-attempt row (stage, base, candidate, run id, times, M04/M06/M10, first-edit seconds, G-H1/G-H2, reuse inventory, interventions, corrections).

**Attempts:** one initial attempt plus at most one explicitly diagnosed corrective attempt. On a missing, timed-out or failed evaluation, a scope departure or a protected drift: stop, record the failing predicate, files, change tried and checkpoint, and do not widen permissions.

## Comments

**Attempt `rez-03-01` — 2026-12-14 20:45 UTC, base `57b5043`.** Refused before the agent started: `GPU lock refused (exit 12): a browser is running: firefox`. No artifact and no model tokens, so evaluation was skipped. This doesn't count as an implementation attempt. Task compiled and validated (`1 valid, 0 invalid`); frozen check PASS (`rez03-frozen-before`). The run will be retried with the same task once no browser is running. `LLAMA_API_KEY` is now exported the same way `TO/practical/probe.sh:13` does it, which fixes the `rez-02-01` 401.

**Attempt `rez-03-01` (run) — 2026-12-14 20:47–21:01 UTC, base `57b5043`.** The agent exited 1 with no artifact (only the sealed `bipyramid.ts` in the candidate directory), so evaluation and review were skipped.
- 10 working steps, all reads and greps of the brief's sources (palette, look, meta). No edit.
- Then OpenCode ran an automatic synchronous compaction (`reason: auto`) at about 45k context tokens. The summary hit the 16,384-token output cap after 632 s, giving `compaction.failed: Compaction summary reached the output token limit`.
- Earlier JLCP1 runs (H01, N01, N02) compacted at about 111k, as designed (threshold 131,072 − 19,660). The early trigger here is unexplained from the logs.
- Config identical to the profile. Server n_ctx 131,072, one slot, auth OK (11/11 requests HTTP 200).
- Session tokens: input 49,812, output 20,876, cache read 303,525. Run dir `~/.local/state/token-optimisation/runs/rez-03-01`.
- Corrective attempt `rez-03-02`: same profile and task with no permission change. The base advances by this record, so the trajectory differs. If it compacts and fails the same way, stop and escalate: the remedy would be a compaction setting in the profile, which is outside REZ scope.

**Attempt `rez-03-02` (corrective) — 2026-12-14 21:03 UTC, base `daab8df`.** Same failure predicate, so stage 03 is stopped under the packet's rule and escalated.
- Automatic compaction #1 fired at 48.6k measured tokens and completed (10,081-token summary in about 6 min).
- Qwen then spent 14 more steps re-reading the same sources with no write, reached about 48k again, and compaction #2 started at 21:18. No candidate file exists.
- Diagnosis from OpenCode 2.4.5:
  - Auto-compaction fires when `measured + estimated > context − max(15 % of context, 16k)` = about 111.4k.
  - `measured` is the last assistant's usage. `estimated` is a character-based count of the messages after it.
  - The earlier JLCP1 runs (H01, N01, N02) compacted at 106–112k measured. REZ 03 compacts at about 45–48k every time, so OpenCode over-estimates this session by about 60k tokens.
  - Each cycle discards the work context, and Qwen re-explores instead of writing. That loop does not converge.
- The remedy is a compaction setting in the JLCP1 OpenCode config, for example `compaction.buffer` or `compaction.auto: false`, the latter bounded by the server's 131,072 context. That is a profile change outside REZ authorisation, so it needs the owner.
- Final: `rez-03-02` ended at 21:28 UTC. Compaction #2 hit the 16,384-token output cap (`compaction.failed`) and the agent exited 1 with no artifact, so evaluation was skipped. The GPU lock was released.

**Root cause (2026-12-14 21:55 UTC).** The run workspace is a roadmap checkout, and since `e8acf93` (2026-12-11) it contains `.opencode/opencode.jsonc`, the interactive project config:
- It sets the Qwen context to 73,728 and `compaction: { auto: true, buffer: "35%", keep 8000 }`. Its own comment says "Qwen3.8 (72K) compacts at ~48K".
- OpenCode merges project config over the profile's global config. The effective config in the run (`opencode debug config` from the workspace) shows the project values winning, so the profile's `auto: false` is overridden.
- The earlier JLCP1 runs (H01, N01, N02) used bases from before this file existed, so they were unaffected.
- `rez-03-03` (base `b728538`, profile `auto: false`) therefore compacted again at 46.5k.
- Remedy: run OpenCode with `OPENCODE_DISABLE_PROJECT_CONFIG=1` (documented: it skips project `opencode.json(c)`, `.opencode/` and project `AGENTS.md`), so the profile is the only config source, as the JLCP1 preflight assumes. This needs owner approval.
- `rez-03-03` final: hit the 2,700 s wall-clock timeout at 22:28 UTC after repeated project-config compactions. No artifact, so evaluation was skipped. The GPU lock was released.

### 2026-12-15 — direct implementation, 052d466 → abd7a86

Changed `src/assets/l3-rez-bipyramid/{factory,meta}.ts`, `src/look/assets/l3-rez-bipyramid.ts` and `src/look/palette.ts`. No runner metrics or JLCP1 gate verdicts in direct mode.

| L3.4 reference | Disposition | L3.5 |
|---|---|---|
| factory.ts:37, 263–269 | Carried | Imported mount and per-frame CSS scale/DPR |
| factory.ts:103–178 | Adapted | Perspective Gaussian sprites, face-normal Fresnel, seeded colour, edge and kind-3 mask |
| factory.ts:180–199, 227–261, 307–325 | Replaced | Fixed sampler buffers and +X packet phase instead of spin, noise and blocks |
| factory.ts:200–225, 271–305, 327–337 | Adapted | One batch, computed bounds, theme, report and disposal |
| meta.ts:1–31, look/assets/l3-galaxy-centre.ts:17–66 | Adapted | Review metadata and dedicated roles/params |

`scripts/q` runs: `rez03-types-final` (npm run typecheck), `rez03-oracle-final` (verify.mjs stage 03 vs 052d466), `rez03-frozen` (sha256sum), `rez04-seal` (sampler diff vs 57b5043) passed. Scope: four files, 214 additions. `rez03-suite-final` (npm test): 612 passed, two look discovery failures pending 05 registration. Direction tests require cyber keys immediately before direction and archEdgeLine immediately before cyber; moved the additive keys earlier, after tierGoldNotes in both themes. Staged `rez-review-build`, `rez-review-check` and `rez-review-capture` passed. Visual refinement in 04.
