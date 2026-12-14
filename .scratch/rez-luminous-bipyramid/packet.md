# JLCP1 execution packet

## Context and scope

`P=.scratch/jarvis-network-panel-design/prototype`, `E=.scratch/rez-luminous-bipyramid` (repo-relative). Read the current `issues/NN.brief.md` and the relevant sections of `spec.md`; use the packet below as the source map. The compiler includes the brief, exact stage allowlist, design requirements and literal source excerpts; the rest of each baseline file is available by path. Do not explore unrelated assets or consume the reference images. Source pin is the baseline in `mutation.json`; successor implementation is read from the selected base commit. No broad context dumps.

| Read-only source (under P) | Exact baseline slice / interface |
|---|---|
| `src/assets/l3-galaxy-centre/sphere.ts` | 1–65: RNG, particle interface, Box–Muller, scales and layout; 67–123: orbital code to discard |
| `src/assets/l3-galaxy-centre/factory.ts` | 25–55 imports, mount, props; 103–178 point GLSL; 181–225 geometry and material; 268–337 sizing, palette resolution, report and handle. 56–101 simplex and 226–267 instancing are omitted. |
| `src/assets/l3-galaxy-centre/meta.ts` | 1–31: `defineAsset`, states/views/budget, approved reference |
| `src/assets/l3-galaxy-centre/factory.test.ts` | 26–65 maths; 67–111 pass/layer/mount; 113–156 motion, tier/switch and report |
| `src/look/assets/l3-galaxy-centre.ts` | 17–65 look convention and sphere counts; 66–133 auxiliary/motion/light. Baseline 5,200 + 700 + 900 points, 54 instanced plates. |
| `src/contract.ts`; `src/asset-meta.ts` | 14–75, 96–99, 152–195 lifecycle and SharedLook; 25–67 preview camera, approval, draw budget |
| `src/look/{rng,blend,param,materials,palette}.ts` | `rng(string) -> () => number`; `sceneBlend(Material, Theme, density)`; `g/p` values via `.value`; `defineAssetLook` at 479–500; palette sphere entries at 336–338, 566–568, 585–637 group/roles |
| `src/asset-pages/{main,AssetPage}.tsx`, `src/asset-pages/hook.ts` | Entry resolves registry; `AssetPage` accepts `AssetRecord`, passes scene theme, exposes `window.assetPage`; readiness waits for two draws. Use existing browser checks from a reviewer staging copy. |
| `src/registry.ts`, `src/meta/compose.ts`, `src/look/assets.test.ts` | Integration only: registry 30–36 (asset imports) and 145–238, resolve/build alternate separately from the panel inventory; compose 20–49, 100–142 and existing L3.4 slot; look tests 18–56 discover the single additional look through asset resolution. |

Derive snippets locally inside the new asset. The only sphere runtime import is its exported empty-mount helper; no extraction of private shader/sampling code, no general renderer. Use `checkHandle`, `motionSignature`, `disposables`, and `sceneBlend` from the shared code. Keep render files React/DOM-free. `mutation.json` is deny-by-default; exact paths are relative to P. `seal` is additionally pinned by hash for the stage. Palette edits are only additive for the three names, with 04 permitted to adjust just their six colour values. Scripts, references, owner approval fields, tests measuring acceptance, package files and frozen layouts are protected. The look discovery test in 05 may add only the narrow candidate-specific resolver/family assertion; independent verification does not read its verdict for candidate identity or composition.

## Run and evaluate (operator, one session per ticket)

Defaults are the existing JLCP1 Qwen3.8 27B profile, serving native MTP and preserving context capacity, caching, policy, preflight and existing GPU lease. Use the existing owner/queue to schedule; no concurrent browser/hardware graphics, second model, server restart over someone else's run, or extra qualification. `TO/practical/probe.sh` is tied to the JQS task catalogue; use its underlying commands here. Do not add these tasks to that catalogue.

1. Prepare one clean committed base with the prior stage accepted (fingerprint and check receipts recorded under `## Comments`). Use one isolated JLCP1 workspace per attempt. For 04 the reviewer supplies a bounded visual diagnosis via the optional notes file; if approved as-is, do not run Qwen. For 05 record owner approval tied to the exact 04 candidate commit and captures in the 04 ticket first.
2. From the repo root, with the established JLCP1 runner environment/relay credential already available:

   ```sh
   E=.scratch/rez-luminous-bipyramid
   profile=TO/profiles/JLCP1
   stage=02                         # 02, 03, 04 or 05
   base=$(git rev-parse HEAD)
   run=rez-"$stage"-01              # new unique id for each attempt
   task=/tmp/opencode/"$run".json
   node "$E/compile.mjs" "$stage" "$base" > "$task"  # optional fourth shell word: reviewer-notes.md (04 only)
   scripts/q "$run"-validate -- node agentkit/src/cli.ts validate task "$task"
   # Serve via TO/practical/serve.sh --spec-type draft-mtp only in the allocated slot if not already serving.
   scripts/q "$run"-agent -- node agentkit/src/cli.ts run task --config "$profile/runner.json" --arm "$profile/arm.json" --task "$task" --run-id "$run" --experiment rez-bipyramid --cache-mode session_switch
   run_dir="$HOME/.local/state/token-optimisation/runs/$run"
   scripts/q "$run"-eval -- node agentkit/src/cli.ts eval --task "$task" --run "$run_dir" --policy .scratch/token-optimisation/isolation/workstation-policy.json
   scripts/q "$run"-collect -- node agentkit/src/cli.ts collect capture "$run_dir" --config "$profile/collect.json"
   scripts/q "$run"-record -- node agentkit/src/cli.ts collect rebuild "$run_dir/raw" --out "$run_dir/run.json"
   ```

3. Use **G-H1 and G-H2** verdicts from `raw/eval.json` for automated acceptance; scoped candidate geometry/contract checks are embedded in the task's evaluator command, not the prompt. The qualification catalogue's registered-asset gates have no REZ fixtures/declarations and must not be reported as passes. On missing/timeout/failed evaluation, scope departure or unauthorized approval, stop and diagnose. `scripts/q` writes under `.scratch/.logs/`; Qwen checks use `$HOME/.agentkit/log-run` as cwd with the absolute path to the repo `scripts/q` in the commands below (see note) or operator-run evaluation, so no logs or dist are included in the candidate diff. Review sealed source changes before taking a patch; never apply unchecked workspace contents. Commit each accepted increment on the working branch, record its predecessor, and run `graphify update .` after code changes. Run the frozen check before and after each stage via `scripts/q <label> -- bash -c 'cd .scratch/agentic-os-observability/prototype && sha256sum -c --quiet ../../jarvis-network-panel-design/original-prototype.sha256'` from an operator checkout. Do not set approval metadata on behalf of the owner.

**Quiet checks in the agent sandbox.** `scripts/q` discovers the git root from cwd. First set `root=$PWD` from the run workspace and `P=$root/.scratch/jarvis-network-panel-design/prototype`; `mkdir -p "$HOME/.agentkit/log-run"` and run e.g. `(cd "$HOME/.agentkit/log-run" && "$root/scripts/q" rez-types -- npm --prefix "$P" run typecheck)`. The scope evaluator snapshots the workspace before running its checks; integrations build in reviewer staging and leave no tracked HTML or capture.

**Budgets.** Wall clock in `mutation.json` is the runner timeout per attempt. Generated and logical input budgets are operator/agent stop targets, not a serving context cap or runner hard enforcement. One initial attempt plus at most one explicitly diagnosed corrective attempt per failed stage; 04 at most two targeted visual passes total. Stop on first clean stage pass, deadline, repeated same failure (three check failures at most), missing dependency, or need for edits outside scope. Return the failing predicate, files, change tried and checkpoint; do not broaden permissions. Verify model/runtime and PF from run pins. For an optional browser check, release/finish the model's GPU slot and coordinate with the existing owner before launching; software captures use explicit SwiftShader, GPU review only on a separate slot.

## Review and measurements (operator)

Review instructions: [ticket 04](issues/04-standalone-review.md) and [ticket 05](issues/05-integration.md). Profile F = compiler and small read set; G = quiet targeted feedback; H = independent CPU geometry/contract and scope; J = cloud diagnosis/owner visual judgement only when needed. This is a practical delivery, not a benchmark arm comparison.

For each attempt append: `stage, base, candidate, run id, start/end UTC, M04 agent seconds, evaluation/capture seconds, M06 generated, M10 logical input, first implementation edit seconds, cloud model + input/output separately, G-H1/G-H2, visual verdict + evidence, reuse inventory, intervention, correction count`. Use `run.json` M04/M06/M10 and raw logs for attribution. First edit is time from agent start to first successful edit/write/patch on an allowed implementation path (include writes via shell if shown); derive from timestamped archived OpenCode event/export and mark `unavailable` if the event or timestamp is absent. Record runner overhead/renderer and owner wait separately; sum local elapsed over attempts without double-counting overlapping times. List carried/adapted/replaced functions with source locations and acceptance outcomes. Estimate savings only with a stated comparator/assumptions; no measured token/time advantage without a measured comparator. All implementation and visual outcomes are pending at preparation.
