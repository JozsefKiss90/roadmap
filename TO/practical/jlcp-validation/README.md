# Ticket 59: offline readiness

These operator tools collect evidence without launching the controller, performing
inference, taking a GPU lease, accessing credentials or changing serving/security
settings. They **do not authorise an experiment** or replace full PF/admission.
The [ticket](../../../.scratch/token-optimisation/issues/59-jlcp11-isolated-validation.md)
and its owner gates remain controlling.

Run from the repository root with the pinned Node runtime:

```sh
scripts/q jlcp59-tests -- node --test TO/practical/jlcp-validation/readiness.test.mjs TO/practical/jlcp/controller.test.mjs
evidence="$HOME/.local/state/token-optimisation/jlcp/<unique-readiness-id>"
scripts/q jlcp59-before -- node TO/practical/jlcp-validation/readiness.mjs snapshot "$evidence/before.json"
scripts/q jlcp59-audit -- node TO/practical/jlcp-validation/readiness.mjs audit "$evidence/readiness.json"
scripts/q jlcp59-after -- node TO/practical/jlcp-validation/readiness.mjs verify "$evidence/before.json"
```

Evidence must be outside this checkout; existing files are never overwritten.
Snapshot/verify cover the complete live panel and prototype trees, including
ignored/untracked files, captures, dependency files, directory inventories, file
modes and symlink targets. Asset symlinks are recorded, not followed. The original
prototype's frozen manifest is separately checked. Evidence contains hashes and
paths, not asset contents. Protect the evidence from the agent; this is not a
signed approval format or a substitute for immutable receipts.

`audit` exits **1 for blocked** and **2 for pending**. It never returns readiness
success: a namespace smoke test and matching pins cannot prove the other gates.
Its report retains exact sandbox command results, relevant public kernel settings,
resolved historical SHAs, pin fingerprint and before/after protection inventories.
The no-network diagnostic is a comparison only, not a fallback isolation mode.
It does not run the authenticated canary or contact the model endpoint.

Before any experiment, also lint the intended external layout:

```sh
scripts/q jlcp59-layout -- node TO/practical/jlcp-validation/readiness.mjs layout /absolute/path/layout.json
```

Input example (use actual absolute paths, not placeholders):

```json
{
  "workspace": "/tmp/opencode/jlcp11-validation/campaign/A/workspace",
  "home": "/tmp/opencode/jlcp11-validation/campaign/A/home",
  "evidence": "/home/jozsef/.local/state/token-optimisation/jlcp/campaign-A",
  "siblings": ["/tmp/opencode/jlcp11-validation/campaign/B"],
  "readOnlySources": ["/usr", "/etc"]
}
```

All layout paths and expanded read-only bind sources are resolved through existing
symlinks. Ancestor/descendant overlaps, live-checkout reach, sibling access and
evidence/home exposure through toolchain mounts are refused. This checks only
the supplied layout, not the effective runtime mount table: supply every expanded
toolchain/home/extra-read-only source and separately audit the actual policy.
The controller and live protection roots cannot be overridden through this input.

## Rebaseline boundary

These tools are deliberately separate from `TO/practical/jlcp/`, whose complete
inventory is pinned. No profile, controller or manifest is regenerated here.
Any future dispatch integration needs a reviewed version change and owner-approved
rebaseline. Do not treat this report as a launch credential or set
`JLCP_REPLAY_AUTHORISED` during readiness.

Remaining gates include the complete spec §5 matrix without critical skips,
historical tree/graph leakage review, sealed packets and campaign budgets, a fresh
same-boot PF, authenticated MTP admission, D's durable review pause, and E's reviewed
unseen adapter. Host sandbox failures must be resolved by an authorised operator
without dropping namespace isolation.
