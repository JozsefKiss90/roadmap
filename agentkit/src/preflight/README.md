# preflight

The security and isolation preflight PF (T-TOK-PF; TOK-SEC-01, TOK-SEC-10, TOK-SEC-13, MET-PRO-10).

Stage: incubation.

```
agentkit preflight --profile <dir> --config <runner.json> [--out <dir>] [--id <pf-id>]
```

`<dir>` holds the profile's `arm.json` (its `profile.source` is the configuration directory checked) and `preflight.json`:

- `resolve_config`: run in a run sandbox; prints the configuration sources as JSON, in OpenCode's `debug config --standalone` form (`[{type, path, info}]`).
- `store_paths`: run in the sandbox; prints `name path` lines (`opencode debug paths`).
- `versions`: commands run on the host whose outputs are pinned.
- `stub_endpoint` (optional): a loopback port where PF serves a fixed completion while it runs, so PF needs no model service.

PF builds a run like the runner's (a one-commit clone of a toy repository, a private home holding the profile) and checks:

| Item | Check |
|---|---|
| (a) | every resolved configuration source is inside the run (no global file is inherited), each setting's winning source is recorded, and no forbidden profile term appears |
| (b) | no permission rule allows everything, push or any shell command; a push to the source repository and writes into it and into the toolchain fail in the sandbox |
| (c) | no session-observer plugin and no MCP server outside the run (claude-mem, any remote MCP) |
| (d) | the model, every agent model and compaction use loopback providers |
| (e) | every provider is at `127.0.0.1`, and the policy permits only loopback endpoints |
| (f) | every store path is in the run's home, its workspace or its private `/tmp` |
| (g) | the runner canary passes, the selftest's external connections are all refused, and the canary connected only to permitted endpoints |

The non-inheritance proof (TOK-SEC-10) is the `non_inheritance` block: a global `"permission": "allow"`, a push or mutation allow, a cloud observer, cloud compaction or agent, and a cloud provider, each `absent` or `present` in the resolved configuration. The isolation selftest (TOK-SEC-13) runs in full. The record (`schema/pf.schema.json`) goes to `<out>/<pf-id>/pf.json`, with raw output under `raw/` and a manifest. It names paths relative to the run, never host paths. Exit 0 PASS, 1 FAIL, 2 unusable input.

`admission.ts`: the runner admits a measured run only under the runner config's `preflight` record, and only if that record passed, was made in the current boot (`/proc/sys/kernel/random/boot_id`), and each recorded version command prints the same output now (MET-PRO-10). Otherwise it refuses (exit 3) before anything starts, and the run's `preflight_id` names the record. The evaluator's G-H7 input (`securityGate` in `src/eval/evaluate.ts`) reads that id, the run's connection log and G-H2.

`checks.ts` holds the configuration checks, tested in `test/preflight/checks.test.ts` with one planted failure per item; `test/preflight/preflight.test.ts` runs PF end to end in the sandbox with a stand-in agent tool.
