# 05: Register the approved standalone candidate as a panel alternate

**Status:** ready-for-agent

**Blocked by:** 04 and owner verdict on that exact candidate

**What to build:** Registry and composition integration only, as an explicit test-only alternate for the L3.4 centre slot. Executor: Qwen3.8 27B via JLCP1. Executable brief: [05.brief.md](05.brief.md). The compiler refuses to build the task without `Owner verdict: approved …` in ticket 04 matching the sealed bytes.

## Ticket card

| | |
|---|---|
| Reuse | L3.4 meta import and `AssetRecord` mapping (`registry.ts:33`, `145–227`), `resolveAsset`/`builtAssets` (`229–238`), `composeScene` approve/override handling (`compose.ts:20–49`, `100–142`), look discovery test pattern (`assets.test.ts:18–56`) |
| Transform | One alternate record resolvable by `L3.5`/id and listed once in `builtAssets`; L3.4 slot selects it only under `options.approve`; narrow L3.5 `family:null` adapter in the look test |
| Preserve | Default composition and inventory unchanged; slot code `L3.4`; neighbouring geometry fingerprints identical; five asset files sealed; no approval-field edits; no generic registry mode |
| Context | Packet integration slices and excerpts; sealed asset in workspace |
| Files | Write `src/registry.ts`, `src/meta/compose.ts`, `src/look/assets.test.ts`; seal all five asset/look/palette files |
| Checks | Agent: quiet `typecheck`, `npm test`. Independent: `typecheck`, geometry/factory/integration oracles, `npm test`, G-H1, G-H2; operator staging build/check/meta and regression catalogue below |
| Timebox | 1,200 s runner; 8k generated; 120k logical input target; stop on out-of-scope regression |

## Acceptance

- [ ] `L3.5` and its id resolve to the standalone asset with the reviewed bytes and no approval metadata edits.
- [ ] Default composition retains L3.4; test-only alternate puts L3.5 alone in its centre slot.
- [ ] Prototype regressions and integrated review pass with original and reviewed asset protected.

## Operator procedure

Follow [packet § Run and evaluate](../packet.md#run-and-evaluate-operator-one-session-per-ticket) with `stage=05`, one session per ticket and the existing JLCP1 Qwen3.8 27B profile, queue and GPU lease. No new harness, catalogue entries or Sprint 2 work.

1. **Before:** clean committed base containing the accepted predecessor (04 owner verdict committed). Run the frozen-original hash check and record the base and receipts under `## Comments`.
2. **Compile and validate:** `node "$E/compile.mjs" 05 "$base" > "$task"`, then `agentkit validate task`. The compiler refuses reference drift (L3.4 sources, the sphere look, `original-prototype.sha256`), seals the five asset files, and checks them against the approved commit.
3. **Run** one isolated JLCP1 workspace, then `agentkit eval`, `collect capture` and `collect rebuild`.
4. **Accept** only on G-H1 and G-H2 passing in `raw/eval.json`, with the embedded evaluator commands all passing. Review the sealed source diff before taking the patch, then commit it on the working branch with its predecessor recorded, and run `graphify update .`. Run the frozen check again afterwards.
5. **Record** the packet's per-attempt row (stage, base, candidate, run id, times, M04/M06/M10, first-edit seconds, G-H1/G-H2, reuse inventory, interventions, corrections).

## Operator integration review

Expose a single explicit alternate `AssetRecord` via `resolveAsset` by id/code and `builtAssets` for the normal asset page and checker; keep it outside the exported default `REGISTRY`/`ASSETS` inventory and `BUILT` (which requires a default inventory entry). This avoids a second expected panel part, a fake stand-in, and churn to the main specification, material table and measure scripts. In `composeScene`, pick the candidate record for the existing L3.4 entry only when `options.approve` includes `L3.5` or `l3-rez-bipyramid`; use that candidate factory/props and existing override semantics. Preserve the logical centre slot and stamp its existing L3.4 group code so mount/centre hooks still work. Return the actual selected `record` in the part. Default `COMPOSITION` remains one entry per slot. In `look/assets.test.ts`, allow the **specific** L3.5 look to use `resolveAsset` and assert `family:null` for that alternate. Preserve the checks for all other look files and candidate id, params, names and freezing checks. No generic registry mode or new routing API.

In addition to quiet `typecheck` and `npm test` (agent can run CPU checks), operator uses an isolated staging copy with approved candidate bytes for `npm --prefix "$P" run build:asset -- l3-rez-bipyramid l3-galaxy-centre`, `npm --prefix "$P" run check -- l3-rez-bipyramid l3-galaxy-centre`, `npm --prefix "$P" run check:meta`, and then `npm --prefix "$P" run build:meta -- --approve L3.5` (the default meta check may use its own override build), each through `scripts/q`.

Run the full regression catalogue against the integration base and the candidate. In a reviewer workspace, reuse `catalogueOf(files)` and `runCatalogue(runs, pinnedDir, files, { doubt: () => true })` from the existing `../roadmap-fixtures/fixtures/gates/catalogue.mjs` as follows: `pinnedDir` is an extracted `git archive <05-base> "$P"`, and `files` are the prototype-relative tracked paths matching its `PINNED_PATHS` (use `git ls-tree`/`git ls-files` in the base checkout). Set `AGENTKIT_WORKSPACE` to each isolated checkout in turn; invoke through `scripts/q` in the renderer slot. Archive both `{runs,rows}` results. Fail new/missing rows or unfinished runs that completed at base. The pre-integration base has an intentionally unregistered look file: the base's pinned look-discovery and registry-id/family assertions will fail for that file in both workspaces. Confirm the exact source of those failures, that the amended tests pass in the integrated candidate, and that independent acceptance passes. Do not copy unrelated JQS declarations or record a JQS gate result.

In the test-only meta build inspect ready/mount/code, noncentre fingerprints versus default and one draw for the alternate. Review default and alternate centre captures on both tiers/themes for crowding, clipping, and unchanged surrounding look; no approval-test outputs ship. Promotion into the default layout needs a separate owner decision.

## Comments
