# 59: Validate JLCP1.1 through isolated experiments A–E

Type: task
Status: ready-for-human
Authorisation: planning only; no experiment authorised by this ticket
Execution: one experiment per owner-approved session, mandatory stop after each
Brief: [59.brief.md](59.brief.md)
Spec: [JLCP1.1](../../../TO/practical/JLCP1.1-spec.md)
Implementation baseline: `f738e68` (audit and freeze before live validation)

## Objective

Validate the controller and local coding profile, **not finish the REZ asset again**.
The original task is complete. Existing assets, approvals and evidence in
`.scratch/holographic-galaxy-panel/` and the current Jarvis prototype are production
history, not experiment inputs or output destinations.

Run A, inspect its report with the owner, and stop. Repeat that process for B, C,
D and E only when separately authorised. A failure is evidence, not permission to
retry, repair the asset manually or move to the next experiment.

## Isolation contract — required before A

- Use an external experiment area such as `/tmp/opencode/jlcp11-validation/<campaign>/`
  for disposable clones; durable evidence belongs under
  `~/.local/state/token-optimisation/jlcp/`. Never put experiment artifacts beneath
  `.scratch/holographic-galaxy-panel/`.
- Pin the controller checkout separately from the task base. For A/B/C archive the
  exact historical `57b5043`; for D archive `1759878`. Resolve and record full SHAs.
  Never overlay current HEAD, a completed factory, current palette changes, later
  reviews, captures, solution patches, or another experiment's candidate.
- Give each experiment a unique chain/run identity, private HOME/XDG directories,
  isolated task clone and dependency preparation. B and C restart at the same
  historical base, **not** at A or B's output. D carries forward only its own
  independently accepted increments.
- Do not mount the live panel, live prototype, operator checkout or sibling run
  directories into the agent sandbox. Authorised sphere reference snippets and
  sealed sampler at the historical base remain permitted.
- Audit historical graph content as well as file trees: a historical graph is not
  automatically free of solution text, embeddings or post-base references. Fail
  admission if queries, instructions or tool paths expose completed solutions.
- Hash the complete live `.scratch/holographic-galaxy-panel/` file inventory,
  including untracked assets and captures, before and after each experiment.
  Record paths, hashes and symlink targets; do not copy asset contents into reports.
  Also verify the frozen-original manifest before/after. No live asset may change.
- All candidate commits stay on isolated `refs/jlcp/<chain>/...` or a disposable
  validation repository. Never cherry-pick or publish them into the completed
  asset history, change its metadata, or push.
- Capture only the isolated candidate in a reviewer sandbox after releasing the
  model GPU lease. Do not overwrite or reuse the original task's capture set.

## Admission and implementation-readiness gate

This ticket does not treat the implementation commit as validation.

- [ ] Re-run the spec §5 offline fixture matrix; record passed, failed and skipped
  cases separately. Resolve the known Bubblewrap loopback failure before live work.
  A skipped sandbox test is not a pass.
- [ ] Audit dispatch, budget accounting, scope checks, recovery, manifest binding
  and owner approval against the specification; close gaps before measuring.
- [ ] Verify runtime/model/tool hashes, effective workspace config, explicit
  instructions, denied operations and bounded graphify/typecheck availability.
- [ ] Produce a fresh same-boot PF for the frozen profile and policy; separately
  verify the authenticated provider canary, active MTP, cache settings, browser
  exclusion and GPU lease cleanup.
- [ ] Freeze a campaign manifest: controller revision, task/evaluator/packet hashes,
  variant differences, sampling, cache mode, context guard, reserves, stage and
  all-inclusive experiment limits. Owner approves finite setup/evaluation/capture
  limits; do not invent a fresh allowance after a timeout.
- [ ] Freeze normalised, source-bound packets before execution. Keep A→B limited
  to the progress gate and B→C limited to packet/range deduplication. Disclose all
  mandatory isolation, permission, instruction and guarded-dispatch confounds.
- [ ] Verify separate A/B/C invocations cannot queue or start the next experiment.
  D may advance tickets within D, but must stop durably at its owner-review gate.
- [ ] Ensure changing controller code or pins invalidates an open chain. If a
  fixture fix changes the baseline, record the revision and owner-approved
  rebaseline before comparing results; do not silently rebuild the manifest.

The existing controller only accepts A–D and is specialised to REZ. E requires a
separately reviewed adapter/packet; it is **not executable yet**. Review D's current
fresh 02 → 03 → optional 04 refinement → 05 behaviour explicitly against the spec:
approval as-is can skip 04 inference, but never skip the 04 review and approval gate.

## Experiment sequence

| Experiment | Fresh task base | Controlled difference / question | Exit gate |
|---|---|---|---|
| A | `57b5043`, stage 03 | Isolated config, original brief/excerpts; mandatory admission and budget guards. Does it produce an accepted renderer? | Report A; stop for owner decision. |
| B | `57b5043`, stage 03 | A + six-read/50%-input implementation checkpoint only. Does it reduce unproductive exploration? | Compare A/B; stop. |
| C | `57b5043`, stage 03 | B + smaller task packet, source-range indexing and duplicate-read suppression only. | Compare B/C; stop; owner selects and freezes the chain variant. |
| D | `1759878`, fresh 02–05 chain | Frozen selected variant; accepted sampler → renderer → independent visual review/refinement → integration, with durable owner pause/resume. | Complete chain report; stop, no E launch. |
| E | Independently sealed unseen base | Comparable new multi-ticket task using the frozen profile; no REZ solution reuse or access to expected solution. | Generalisation report and explicit limits; stop. |

### Per-experiment procedure

1. Owner names the one experiment, unique chain ID, frozen variant and authorised
   resource window. Record the decision under Comments before setting the runtime
   authorisation variable. Never leave an unattended queue or global authorisation.
2. Verify isolation, live-asset hashes, PF, manifest and exclusive hardware slot.
   Record blocked admissions separately; no inference on an admission failure.
3. Execute only that experiment. Enforce cumulative stage allowances across
   corrections/resumes. Allow at most one diagnosed correction per stage within
   its remaining allowance. No free retries or hand edits to achieve acceptance.
4. Evaluate independently with frozen oracles, protected/scope checks and G-H1/G-H2.
   For D, capture and bind the owner's decision to that exact candidate commit,
   sealed bytes and capture digest; changed evidence invalidates approval.
5. Record results, recheck live-asset and frozen-original hashes, release leases,
   unset runtime authorisation and reset only this experiment's owned serving
   override. Never stop another owner's service.
6. Present the report and recommendation. **Stop even on success.** An owner
   decision to proceed is required in a later session; it is not automatic.

For E, first agree a genuinely unseen task, comparable complexity, explicit
multi-ticket dependencies, allowed paths, protected hashes, independent evaluator
and finite budgets. Keep the evaluator/expected solution outside model access.
Use a chain without owner decisions for any unattended claim; otherwise report it
as owner-gated. A single successful E is practical evidence, not formal qualification.

## Required evidence and verdict

For every attempt retain: experiment/chain/stage IDs; full base SHA and variant
fingerprint; admission/PF result; request and read counts; repeated ranges and tool
bytes; first substantive edit time/path or null; peak context; cumulative logical
input and generated tokens (including reasoning/summary usage); missing usage;
compaction count/time/tokens; M04; setup, canary, verification, evaluator, capture,
cleanup and total time; remaining allowances; candidate digest/commit; independent
gate receipts; corrections and human interventions; before/after isolation hashes.
Report first-pass and corrected outcomes separately and G-H5 as unavailable.

Task pass requires independent acceptance within budget, intact protected hashes,
complete receipts and no operator implementation repairs/prompts/commits/relaunches.
A safe budget/checkpoint stop is a **controller safety success, task failure**.
An admission refusal is **blocked**, not a model failure. No result approves or
replaces the completed asset.

## Acceptance checklist

- [ ] Admission/isolation gate evidenced; no skipped critical checks.
- [ ] A completed or bounded-stopped, reported and owner-reviewed before B.
- [ ] B completed or bounded-stopped, reported and owner-reviewed before C.
- [ ] C reported; selected variant explicitly frozen before D.
- [ ] D independently evaluated, durable 04 owner gate demonstrated and reported.
- [ ] E adapter reviewed, unseen packet sealed, run separately and reported.
- [ ] All live asset/frozen-original hashes unchanged; no experimental integration
  into the completed panel and no pushed commits.
- [ ] Final practical recommendation distinguishes safety, task completion,
  comparative evidence and generalisation; no unsupported qualification claim.

## Comments

2026-12-16 — Ticket created at owner request. Planning only: no experiment,
service change, GPU lease, inference or replay was started. Original REZ work
remains complete. Experiments are validation artifacts, not replacement assets.

2026-12-16 — Owner selected **readiness gates only**, not experiment A or the
complete sequence. Added standalone offline readiness/protection/layout tools and
six tests without modifying the pinned profile/controller or refreshing manifests.
Combined JLCP/readiness tests: 15 pass, 0 fail, 0 skip. Agentkit: 198 pass, 0 fail,
42 skip. Direct namespace probes reproduce loopback and UID-map permission errors;
root cause remains unproven and no security settings were weakened. Readiness is
**blocked**, and the acceptance checkboxes remain open. Live panel/prototype
inventories and frozen-original checks are unchanged over the readiness checks.
See [readiness report](../diagnostics/jlcp11-readiness-2026-12-16.md) for evidence,
coverage gaps and the authorised-host-operator handoff. No live run started.

2026-12-16 — A readiness follow-up, **offline only**. Kernel audit now confirms
AppArmor `unprivileged_userns` denied Bubblewrap `net_admin` and `setpcap`
(`.scratch/.logs/a-host-20261216-155002.log`). Added and syntax-checked an
executable-specific [temporary profile and runbook](../../../TO/practical/jlcp-validation/README.md#a-local-namespace-remediation-and-offline-rehearsal).
Owner chose to continue offline; no privileged load or host change was made.
The [A rehearsal](../../../TO/practical/jlcp-validation/a-ready.mjs) verified
the original controller/tool pins, exact packet and evaluator, historical
one-commit archive (5,489 entries), seven protected hashes, ancestor graph and
seven REZ Markdown cache references. The expanded plan has nine read-only
sources and only workspace, private home and network directory writable.
Evidence: `~/.local/state/token-optimisation/jlcp/a-readiness-MVwGDG/report.json`.
Protected inventories and frozen original unchanged. JLCP/readiness fixtures:
18 pass, 0 fail, 0 skip (`.scratch/.logs/a-tests-20261216-155657.log`).
**Blocked at namespace startup**: actual sandbox probes and the 42 previously
skipped Agentkit cases remain unverified. Pending: administrator remediation,
effective sandbox/forwarding and PF evidence, owner-reviewed campaign limits
and runtime enforcement, authenticated provider/MTP and cleanup checks. No
experiment, inference, service change or profile rebaseline authorised.

2026-12-16 — **Sandbox verification passed on this boot.** The owner reported
`jlcp-bwrap` already loaded; both namespace probes passed. Agentkit: 240 pass,
0 failures, 0 skips, including all 42 former skips. The first historical A
rehearsal exposed a missing Graphify interpreter alias (exit 127). Owner approved
the narrow rebaseline `8804a417`: recreate uv's minor-version symlink inside
Bubblewrap, pointing to the existing read-only 3.13.18 mount. No new host mount.
New fingerprint `cec3f2cdfd52a58ed5304fccfd12259f7d35388651ec131c3e9cd363a11fc2a7`.
Earlier PFs and chain fingerprints cannot be reused.

JLCP/readiness: 18 pass, no skips. Historical rehearsal passed private mounts,
offline dependencies, effective config, bounded graph query and typecheck
(2.173 s / 15 s). Evidence: `~/.local/state/token-optimisation/jlcp/a-readiness-4LLoHM/report.json`.
Separate Agentkit isolation selftest: 34/34 passed with historical `57b5043`
and an ephemeral loopback stub because 8081 was occupied. That diagnostic is
**not** the pinned PF. Final live inventories and frozen original unchanged.
Logs under `.scratch/.logs/`: `sandbox59-agentkit-20261216-160734.log`,
`sandbox59-tests-20261216-161007.log`, `sandbox59-verified-20261216-161020.log`,
`sandbox59-isolation-20261216-161118.log`, `sandbox59-final-20261216-161157.log`.
No experiment, inference or service change. Still require a fresh pinned PF
with port 8081 free, campaign enforcement/approval and live admission gates.

2026-12-16 — **Pinned offline PF passed** after the owner freed 8081 and closed
Firefox. Controller preflight `694b50db-5281-4a74-b553-5f853886ba59` used the
synthetic credential and loopback stub on 8081: 7/7 items, 34/34 selftests.
The runner's `admitUnderPreflight` independently accepted the stored record
against the current profile file list, resolved policy, boot and tool versions.
Evidence: `~/.local/state/token-optimisation/jlcp/pf/694b50db-5281-4a74-b553-5f853886ba59/pf.json`;
logs `.scratch/.logs/pf59-pinned-20261216-161549.log` and
`.scratch/.logs/pf59-admission-20261216-161700.log`. Stub released 8081;
protected inventories and frozen original unchanged. No model replay or GPU
lease. Campaign enforcement, owner approval and live checks remain pending.

2026-12-16 — Owner explicitly approved **A only**, chain `renderer-a-01`,
JLCP1.1 at `8804a417`, base `57b5043`, stage 03, current exclusive window.
300,000 logical input / 16,000 generated / 2,700 runner seconds cumulative,
one diagnosed correction maximum. Two setups and two evaluations at most
(1,200 seconds each), 300 seconds cleanup, no capture, 7,800 seconds overall.
Use original A packet, external isolated workspace and isolated refs. Stop after
the report, including on refusal or failure. No B–E or live asset integration.

2026-12-16 — First A admission refused before service startup: Firefox reopened.
No GPU lease, inference or model attempt. Inventories unchanged. Original receipt
retained at `~/.local/state/token-optimisation/jlcp/window-renderer-a-01/window.json`.
Owner confirmed Firefox closed and explicitly authorised one pre-launch resume
under the original clock and remaining budgets, same chain, no extra allowance.

2026-12-16 — [A report](../diagnostics/jlcp11-renderer-a-01.md): resumed
admission **blocked** at the live provider canary. No task request, candidate
or correction. GPU lease released, serving reset, protected inventories and
original unchanged. Stop for owner review. A remains incomplete; no B launch.

2026-12-16 — Owner approved two authenticated one-token diagnostics and a
narrow rebaseline only. [Canary diagnosis and verification](../diagnostics/jlcp11-renderer-a-01.md#follow-up--2026-12-16-two-owner-approved-one-token-probes):
the provider returned the pinned file identity instead of the request alias.
Corrected both response paths; live validator passed. 21 offline tests passed,
none skipped. Only dispatch and its tests changed in the pinned manifest.
New fingerprint `fb07a710160acde51ed11e133ff780be6b169170c123a47f503d4cb10d1d8819`.
Keep the old chain and evidence; a new A window needs fresh owner approval
and matching campaign evidence. Neither A nor B was launched in this follow-up.

2026-12-16 — Owner approved fresh execution of **A only**, `renderer-a-02`,
controller `682a16ba`, historical `57b5043` stage 03. Original A limits:
300,000 logical input, 16,000 generated, 2,700 runner seconds including
15 s verification, one diagnosed correction within those totals, 1,200 s each
per setup/evaluation, 300 s cleanup and 7,800 s overall. No capture, no B.
Same-boot PF `694b50db-5281-4a74-b553-5f853886ba59` re-admitted against
the unchanged profile, policy and tools. Keep `renderer-a-01` intact.

2026-12-16 — [Fresh A report](../diagnostics/jlcp11-renderer-a-02.md):
`renderer-a-02` **blocked before task launch**. The pinned-file canary
returned valid usage (56 input, 1 generated). Another gateway request triggered
`concurrent or premature dispatch`. No task generation, candidate or evaluation.
GPU released, service reset, assets unchanged. A remains incomplete. Stopped
for owner review; no retry or B.

2026-12-16 — Owner approved the narrow canary/controller fixture rebaseline
and one authenticated one-token probe through the sandboxed OpenCode gateway.
Admission only: stop before task launch and release the lease and service.

2026-12-16 — **Canary continuation blocker resolved** in `69e8c2ac`.
The real OpenCode stub fixture reproduced the refusal by changing only the
finish reason from `stop` to `length`. OpenCode requested a continuation
after the gateway closed. A valid one-token admission now returns a terminal
acknowledgement to the client while preserving real usage and provider finish
in the receipt. Task streaming and refusal of additional requests remain in
force. New fingerprint `7860e65afc5c922cefbdade4d581fc97ddf2088c2288a90b00e871b06d53eef9`.

22 offline tests passed, zero skipped. Same-boot PF admitted; isolated live
`prepare` passed with a `length` finish, pinned file, 56 input / 1 generated,
369 ms, no refusal and zero task requests. GPU release and reset exited 0;
port free, override removed, service inactive, protected inventories unchanged.
Evidence under `~/.local/state/token-optimisation/jlcp/`:
`unblock-1797446166/probe/result.json` and `a-readiness-69iGAW/report.json`
(fresh passing rehearsal). Prior chains remain blocked historical records.
Fresh A execution requires a new owner-approved window; no renderer retry or B.

2026-12-16 — Owner approved fresh A only, `renderer-a-03`, and confirmed
Firefox closed. Controller `69e8c2ac`, rehearsal `a-readiness-69iGAW`,
stage 03 at `57b5043`. Original limits: 300,000 logical input, 16,000 generated,
2,700 cumulative runner seconds including verification, one diagnosed correction
at most, 1,200 s each per setup/evaluation, 300 s cleanup, 7,800 s overall.
No capture, integration or B. Preserve both refused admissions and stop after A.

2026-12-16 — [A-03 report](../diagnostics/jlcp11-renderer-a-03.md):
admission passed; **bounded task failure** at `denied tool` on the first
settled completion (16,767 input, 980 generated; M04 31.965 s). No edit,
correction, evaluation or publication. GPU released, service reset, protected
inventories and original unchanged. A reported; owner review pending. No B.
