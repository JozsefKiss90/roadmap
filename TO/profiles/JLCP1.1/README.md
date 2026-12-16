# JLCP1.1 — controlled practical profile

**Execution suspended.** Implements the [JLCP1.1 experiment](../../practical/JLCP1.1-spec.md).
The controller is `TO/practical/jlcp/controller.mjs`. The normal `probe.sh` and direct
Agentkit launches cannot run this arm: `controlled-dispatch` requires a measured
runner with a private gateway. No interactive OpenCode settings are changed.

## Reproducibility

`manifest.json` pins the actual parent revision and files, controller, compiler,
evaluator, schemas, task inputs, child policy, config, wrappers and inherited tools.
The parent remains historical evidence. Four files differ from its published manifest:

| Parent input | Child decision |
|---|---|
| `README.md` | Supersede the updated practical invocation and rollback guidance locally. |
| `DEVIATIONS.md` | Retire the temporary REZ exception and superseded compaction diagnosis. |
| `home/.config/opencode/opencode.json` | Adopt auto and background off. Disable project config and model discovery. Supply the base `AGENTS.md` explicitly. |
| `runner.json` | Replace the temporary preflight pointer with the last passing child PF. Same boot, profile, policy and versions are mandatory. |

Two read-only toolchain mounts provide the installed graphify environment and its
Python interpreter. Its bounded query wrapper copies the **historical** graph into
the private home to avoid changing the query stamp in the clone. The only other
shell action is `jlcp-typecheck`. A private-home fixture measured 2.24 s; the
controller reserves 15 s for a terminal, offline typecheck (zero model tokens).
Independent evaluation must finish within 1,200 s. The separate preflight stub
never substitutes for the authenticated admission canary.

Offline checks from the repository root:

```sh
scripts/q jlcp-test -- node --test TO/practical/jlcp/controller.test.mjs
scripts/q agentkit -- npm run agentkit:test
```

Only when deliberately revising the audited baseline, run
`node TO/practical/jlcp/profile.mjs build` and review the regenerated files and hashes.
Admission verifies pins without updating them. In particular, changing controller
code invalidates an open chain.

## After owner authorisation

The following is an operator procedure, not an instruction to start a run.
Use the pinned Node version. Set `JLCP_REPLAY_AUTHORISED=1` only for the authorised
window. With browsers closed and **8081 free**, run:

```sh
ctl=TO/practical/jlcp/controller.mjs
scripts/q jlcp-pf -- node "$ctl" preflight
```

PF uses an offline stub and a synthetic credential. Keep the historical PF folders.
After PASS, within the allocated service slot, start the pinned MTP service with
`TO/practical/serve.sh --spec-type draft-mtp` and provide `LLAMA_API_KEY` by name
in the operator environment. A missing credential is a refused admission.

```sh
scripts/q jlcp-a -- node "$ctl" run renderer-a A
```

Use unique chain names. A/B/C start at `57b5043`; A preserves original excerpts,
B adds the progress gate, C also reduces the packet and filters duplicate ranges.
All have the same guarded route, tool allowlist, explicit instructions and budget
limits. The gateway counts rendered inputs via `/apply-template` and `/tokenize`,
requests one capped non-streaming completion and releases it as SSE only after
checking usage and every tool call. This changes first-byte latency versus JLCP1.
Unaccounted dispatches retain their reservations and cannot be resumed.

Run D only after selecting and freezing C. It starts at `1759878` and publishes
accepted commits under `refs/jlcp/<chain>/`, never the working branch. It stages
03 for review before spending an optional 04 refinement. At `awaiting_owner`,
inspect the reported capture manifest, interactive HTML and the ticket 04 rubric.
Pass the owner's explicit decision as a JSON file outside the workspace:

```json
{"verdict":"approved","commit":"<reported candidate SHA>","digest":"<reported capture digest>"}
```

Use `rejected` plus `diagnosis` for bounded refinement. Resume the same chain with
`scripts/q jlcp-owner -- node "$ctl" run <chain> D <decision.json>`. Changed
evidence invalidates the verdict. The controller records approval on the isolated
history before compiling 05; a model cannot supply it. The prescribed owner
decision is separate from task execution. A bounded stop is not a task pass.
E needs a separate, unseen, sealed task packet; this REZ adapter makes no
generalisation or formal qualification claim.

Admission records, per-attempt reports, receipts, candidate bytes and atomic
checkpoints live under `~/.local/state/token-optimisation/jlcp/`. A repeated
invocation with the same chain and variant checks the existing checkpoint.
Never delete a stopped attempt to obtain a free retry. Reports use cumulative
stage counters, including any correction, and separate M04, setup, canary,
verification, evaluation and capture timings. G-H5 is unavailable.

## Rollback

Stop dispatch, verify lease release in the run's `raw/gpu-lock.jsonl`, retain
all receipts and remove the temporary service override with
`TO/practical/serve.sh --reset`. Unset the authorisation variable. Re-admit
before any future run.
