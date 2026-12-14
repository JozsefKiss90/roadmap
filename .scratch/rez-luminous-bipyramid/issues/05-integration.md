# 05: Register the approved standalone candidate as a panel alternate

**Status:** ready-for-agent

**Blocked by:** 04 and owner verdict on that exact candidate

- [ ] `L3.5` and its id resolve to the standalone asset with the reviewed bytes and no approval metadata edits.
- [ ] Default composition retains L3.4; test-only alternate puts L3.5 alone in its centre slot.
- [ ] Prototype regressions and integrated review pass with original and reviewed asset protected.

Expose a single explicit alternate `AssetRecord` via `resolveAsset` by id/code and `builtAssets` for the normal asset page and checker; keep it outside the exported default `REGISTRY`/`ASSETS` inventory and `BUILT` (which requires a default inventory entry). This avoids a second expected panel part, a fake stand-in, and churn to the main specification, material table and measure scripts. In `composeScene`, pick the candidate record for the existing L3.4 entry only when `options.approve` includes `L3.5` or `l3-rez-bipyramid`; use that candidate factory/props and existing override semantics. Preserve the logical centre slot and stamp its existing L3.4 group code so mount/centre hooks still work. Return the actual selected `record` in the part. Default `COMPOSITION` remains one entry per slot. In `look/assets.test.ts`, allow the **specific** L3.5 look to use `resolveAsset` and assert `family:null` for that alternate. Preserve the checks for all other look files and candidate id, params, names and freezing checks. No generic registry mode or new routing API.

In addition to quiet `typecheck` and `npm test` (agent can run CPU checks), operator uses an isolated staging copy with approved candidate bytes for `npm --prefix "$P" run build:asset -- l3-rez-bipyramid l3-galaxy-centre`, `npm --prefix "$P" run check -- l3-rez-bipyramid l3-galaxy-centre`, `npm --prefix "$P" run check:meta`, and then `npm --prefix "$P" run build:meta -- --approve L3.5` (the default meta check may use its own override build), each through `scripts/q`.

Run the full regression catalogue against the integration base and the candidate. In a reviewer workspace, reuse `catalogueOf(files)` and `runCatalogue(runs, pinnedDir, files, { doubt: () => true })` from the existing `../roadmap-fixtures/fixtures/gates/catalogue.mjs` as follows: `pinnedDir` is an extracted `git archive <05-base> "$P"`, and `files` are the prototype-relative tracked paths matching its `PINNED_PATHS` (use `git ls-tree`/`git ls-files` in the base checkout). Set `AGENTKIT_WORKSPACE` to each isolated checkout in turn; invoke through `scripts/q` in the renderer slot. Archive both `{runs,rows}` results. Fail new/missing rows or unfinished runs that completed at base. The pre-integration base has an intentionally unregistered look file: the base's pinned look-discovery and registry-id/family assertions will fail for that file in both workspaces. Confirm the exact source of those failures, that the amended tests pass in the integrated candidate, and that independent acceptance passes. Do not copy unrelated JQS declarations or record a JQS gate result.

In the test-only meta build inspect ready/mount/code, noncentre fingerprints versus default and one draw for the alternate. Review default and alternate centre captures on both tiers/themes for crowding, clipping, and unchanged surrounding look; no approval-test outputs ship. Promotion into the default layout needs a separate owner decision.

## Comments
