# JLCP1.1 ticket 59 — readiness-only result

**Verdict: blocked. No live experiment is authorised or started.**

Owner selected **readiness gates only** in this session. No service changes, GPU
lease, inference, replay, candidate publication or host security changes occurred.
This is not completion of ticket 59's A–E acceptance checklist.

## Implemented

- [Offline readiness tools](../../../TO/practical/jlcp-validation/README.md):
  reproducible namespace diagnostics, profile/tool pin verification, full historical
  base resolution and before/after protection evidence.
- Protection includes ignored/untracked live panel and prototype files, captures,
  empty directories, modes and symlink targets. Missing roots and special files
  fail closed; symlinks are not followed. Original frozen manifest checked separately.
- Layout lint rejects controller/live-tree, ancestor/descendant, private-home,
  sibling and evidence overlaps, including symlinked/future paths and expanded
  read-only mount sources.
- Reports distinguish **blocked** from **pending**, always refuse to claim full
  admission and cannot launch an experiment. Evidence is created exclusively
  outside the checkout, without overwriting existing files.
- The pinned profile/controller are unchanged. The new operator tools remain
  outside their pinned inventory; wiring them into live dispatch would require a
  separately reviewed rebaseline. They are evidence tools, not runtime enforcement.

## Evidence

Durable evidence directory:
`/home/jozsef/.local/state/token-optimisation/jlcp/readiness-59-20261216/`

| File/check | Result |
|---|---|
| `protection-before.json` + final verify | Live panel/prototype inventories unchanged |
| `readiness-final.json` | Blocked; includes command results, harness hashes, boot ID, original checks and inventories |
| Profile/tool pins | Pass; fingerprint `37359b1ef58aac4693319b71e16c114835e7e4b6b721a0b3d25a54c6ddfe3ba0` |
| Original prototype manifest | Pass before and after |
| A/B/C base | `57b50432d42946e838a9146d7e841a69ac04a9eb` (resolved only) |
| D base | `175987801b2e1b794ffd877924091eac8a63fe52` (resolved only) |
| JLCP controller + readiness tests | 15 passed, 0 failed, 0 skipped |
| Agentkit | 198 passed, 0 failed, **42 skipped** |

Logs are in `.scratch/.logs/`:
`jlcp59-offline-verified-20261216-152027.log`,
`jlcp59-agentkit-20261216-151824.log`,
`jlcp59-readiness-final-20261216-152027.log`,
`jlcp59-protection-after-20261216-152000.log`.
The readiness audit's exit 1 is the expected blocked verdict, not a passed check.

## Sandbox blocker — directly reproduced

Bubblewrap 0.9.0, minimal read-only `/usr` toolchain, empty environment:

1. `--unshare-all`: exit 1,
   `bwrap: loopback: Failed RTM_NEWADDR: Operation not permitted`.
2. Diagnostic without network unsharing: exit 1,
   `bwrap: setting up uid map: Permission denied`.

The second probe is **not** an allowed execution fallback.
Public host settings show `unprivileged_userns_clone=1`,
`apparmor_restrict_unprivileged_userns=1`, `max_user_namespaces=467376` and
current process label `unconfined`. These observations do not identify the exact
kernel/LSM/container restriction. Do not claim AppArmor is proven to be the cause.
No sysctl, capabilities, AppArmor or sandbox flags were changed.

An authorised host operator must investigate namespace/UID-map restrictions,
provide a working execution environment, and rerun the same probes and full policy
selftests. A namespace smoke-test success alone is insufficient.

## Spec §5 evidence coverage, not a blanket acceptance

| Required area | Current offline evidence | Remaining gap |
|---|---|---|
| Conflicting project config/instructions | Real OpenCode stub tests pass with isolation off/on | Effective permissions and actual sandbox denial checks |
| Stale boot/policy, missing key, 401, browser, MTP | Unit/stub refusal cases pass | Full isolated PF/admission and actual cleanup, no critical skips |
| Six/batched reads, half input, cosmetic edit | Gate fixtures pass | End-to-end sandbox observation |
| Exact limits and verification reserve | Reservation/cap fixtures pass | Whole-run reserve/cleanup evidence under real sandbox |
| Cache, interrupted response, retry, usage | Ledger/stub fixtures pass | Full frozen campaign measurement |
| Recovery, scope, changed captures | Checkpoint helper fixtures pass | Crash-point orchestration and durable D review pause/resume |

The new six readiness tests cover full inventory changes, symlink/missing/special
file refusal, layout aliases/overlaps, read-only mount reach and sandbox-result
classification. They do not reduce the 42 skipped Agentkit tests to passes.

## Still required before A

- Resolve the sandbox blocker without weakening isolation; execute all critical
  policy/selftest/acceptance cases.
- Complete the dispatch/budget/recovery audit, actual sandbox layout and sibling
  denial checks. The layout lint only examines operator-supplied paths.
- Audit historical trees **and graph contents** for solution leakage; resolve-only
  historical SHAs and copied historical graphs do not establish non-contamination.
- Seal source-bound packets, evaluator hashes, selected variant, sampling/cache
  settings and finite all-inclusive setup/evaluation/capture limits.
- Owner-approved rebaseline for any controller/profile changes; no pin refresh here.
- Fresh same-boot PF and separately authorised authenticated provider/MTP canary,
  browser exclusion and GPU lease cleanup.
- Demonstrate D's exact-candidate durable owner gate before stage 05.
- E still needs a reviewed unseen task and adapter.

After those gates, the owner must name the one experiment, chain identity and
resource window. Run only that experiment and stop for review.
