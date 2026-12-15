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

### 2026-12-15 — owner revision 9a33522 and historical catalogue result

The owner superseded the centre swap: the sphere stays mounted, including in all-assets test builds. Eight REZ markers now replace the green outer tier stacks, one per non-notes wedge, with twice the lit crystal height and a slightly widened halo gap. Focus reveals the full tier title with Titles off. `ring-final-tests`, `ring-final-types`, `ring-final-build`, `ring-after` and `ring-review` passed. The browser clicked all eight markers in dark/high and light/low and verified each full title. Preview: `.scratch/.logs/tier-pyramids.html`.

The pinned `rez05-regression` comparison was for **6a52d50 → 05db0df**, before this revision. It exited 1: 1,615 → 1,629 rows, 33 → 32 failing. Four removed and 18 added rows comprise 14 passing standalone checks and four changed `check-meta-17` rows (two bloom failures became passes, one bloom diagnostic changed, one new low-tier failure). Approving every asset directory had selected REZ instead of L3.4, so L3.4 was missing from effects receipts. `ring-recheck17` repeated the all-assets low-tier case on 9a33522: all 29 received low, including L3.4.

Both historical runs had the two pinned discovery failures and incomplete `check-meta-18` (click stability timeout) and `check-layout` (staging lacks Git metadata). Full catalogue not rerun on 9a33522. Historical results: `.scratch/.logs/rez05-05db0df/{base,candidate}.json`.

### 2026-12-15 — direct integration, base 6a52d50 → candidate 05db0df

Owner approval received in chat for 7a3676d. `scripts/q` runs `rez05-evidence`, `rez05-seal`, `rez05-locked`, `rez05-before` and `rez05-after` verified the capture manifest, the approved sources, sphere and frozen original. No JLCP1 run metrics or gate verdicts in direct mode.

- `src/registry.ts`: adapted L3.4 import and record mapping (33, 200–238) for a single preview record outside the default list. Typecheck caught the optional views field; applied the registry's `DEFAULT_VIEWS` fallback.
- `src/meta/compose.ts`: reused `entryMode` and the factory/props path (100–142), selecting the alternate only for the explicit L3.5 code or id and keeping the group code L3.4.
- `src/look/assets.test.ts`: adapted look discovery (18–56) for that id and checked its null family without changing D14.
- `rez05-types-final`, `rez05-tests-final` (614 passing), `rez05-oracle-final` (verify.mjs stage 05: geometry, lifecycle, both keys, default sphere, neighbour fingerprints), `rez05-assets` and `rez05-assets-check` (both standalones) passed. `rez05-graph` refreshed the code graph. First staging `check:meta` lacked the parent directory's `original-prototype.sha256`; restored that fixture from 6a52d50 in the isolated review, baseline and candidate copies.
- `rez05-meta-recheck`, `rez05-meta-build` (`--approve L3.5`) and `rez05-panel-capture` passed. Eight settled panel views compared across high/low and dark/light: L3.4 mount intact, one alternate Points batch, sphere absent on override, identical non-centre fingerprints, no console or network errors. Visual review of `centres.png`: both tips clear the rings and adjacent symbols in each view; low on dark is fainter. Local preview and browser evidence: `.scratch/.logs/rez05-05db0df/` (`panel.html`, PNG and JSON pairs).
