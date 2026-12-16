# Ticket 59: offline readiness

These operator tools collect evidence without launching the controller, performing
inference, taking a GPU lease, accessing credentials or changing serving/security
settings. They **do not authorise an experiment** or replace full PF/admission.
The [ticket](../../../.scratch/token-optimisation/issues/59-jlcp11-isolated-validation.md)
and its owner gates remain controlling.

Run from the repository root with the pinned Node runtime:

```sh
scripts/q jlcp59-tests -- node --test TO/practical/jlcp-validation/*.test.mjs TO/practical/jlcp/controller.test.mjs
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

## A: local namespace remediation and offline rehearsal

The kernel audit on 2026-12-16 recorded a transition into `unprivileged_userns`
and AppArmor denials of `setpcap` and `net_admin` for Bubblewrap in the same
second as the failing minimal probe. The previous UID-map comparison is not
proof that a second, independent restriction exists.

`jlcp-bwrap` is an Ubuntu 24.04 AppArmor profile for the system `/usr/bin/bwrap`
executable. **It affects all local users invoking that executable**, not just A.
It permits user namespaces without switching off the global AppArmor restriction.
Review locally before use. From the repository root, an administrator can load
it temporarily (until reboot or removal). `-a` adds, never replaces; stop if an
existing policy conflicts. Do not supply a sudo password to the agent.

```sh
scripts/q a-parser -- /usr/sbin/apparmor_parser -Q -T TO/practical/jlcp-validation/jlcp-bwrap
sudo apparmor_parser -a -T TO/practical/jlcp-validation/jlcp-bwrap
scripts/q a-offline -- node TO/practical/jlcp-validation/a-ready.mjs
scripts/q a-agentkit -- npm run agentkit:test
```

Inspect the Agentkit totals: a successful process with critical skips still
blocks A. To unload **only if you added this exact profile**, after all sandbox
work has stopped, use `sudo apparmor_parser -R TO/practical/jlcp-validation/jlcp-bwrap`.
Recheck the active host policy and PF before measurement; temporary success does
not survive removal or a reboot.

The rehearsal verifies the existing pins, initial A packet and evaluator, and
builds an external one-commit historical clone. It checks the complete archive
tree, protected files, graph provenance, graph cache references, known solution
markers and the expanded mount plan. It uses no completed candidate or preceding
experiment. The graph checks are specific to the pinned tree, not a general
solution detector. Seven Markdown cache files reference REZ, including the
stage-02 sampler interface. Unresolved graph labels cover external modules, a
fixture path and a historical design document; they do not supply a renderer.

Only when the namespace probe works does it attempt private-home isolation,
offline dependencies, effective config, bounded graph query and reserved
typecheck inside Bubblewrap. These checks disable provider forwarding and use a
synthetic credential. They cannot establish actual network isolation or canary
success. The clone is deleted in `finally`; an exclusive evidence directory
under `~/.local/state/token-optimisation/jlcp/a-readiness-*` retains `before.json`
and `report.json`. A zero exit means **offline-only**, never launch permission.

Before any live window, review the evidence against the actual runner (which
also strips files, sets up forwarding, and acquires a lease). The rehearsal's
static checks are not controller enforcement. The proposed A envelope for owner
review is 2,700 s cumulative runner including the 15 s verification reserve,
300,000 logical input and 16,000 generated tokens, at most two setups of 1,200 s
each including canary, two evaluations of 1,200 s each, zero capture time and
300 s total cleanup, with **7,800 s total wall time** from admission. No new
allowance on resume. This proposal is neither approved nor enforced by the
current pinned controller. Explicitly review the enforcement/rebaseline and
resource window before A.
