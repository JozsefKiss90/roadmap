# CFG-E0: the baseline OpenCode profile (T-OCO-1)

E0 is the arm every OpenCode experiment starts from (OCO-01). It is the ticket-07 configuration with no cloud component. `DEVIATIONS.md` lists every difference from ticket 07 and its reason.

## Layout and the profile mechanism

The mechanism is `TO/profiles/profile.mjs` (tests: `node --test TO/profiles/profile.test.mjs`). An arm is one folder, and deleting the folder deletes the arm (OCO-NFR-01).

| Path | What |
|---|---|
| `profile.json` | The hand-written inputs of the manifest, including the measured fixed prefix |
| `manifest.json` | OCO-03, written by `node TO/profiles/profile.mjs manifest TO/profiles/E0`, never by hand. It holds the arm id, the parent, the mechanisms, the pinned tools with sha256, the install prefix, the environment, the profile sha256 the runner records, the fixed prefix, the requirement ids, every file with its sha256, and the tree's sha256. Schema: `TO/profiles/profile-manifest.schema.json`. |
| `arm.json` | The runner's arm. `opencode run --standalone --archived --format json --title agentkit-run`, sampling pinned, no mechanisms. |
| `home/` | Copied whole into the run's private home. `home/.config/opencode/opencode.json` is the only configuration OpenCode reads. |
| `home/prefix/` | **OCO-04, the per-arm install prefix.** A third-party tool is installed only here, pinned by version and sha256 in `profile.json` `prefix_tools`, after TOK-SEC-05 admission. Never with `-g`, into the user's npm or cargo home, or into `~/.config`. The arm's command puts `$RUN_HOME/prefix/bin` first on PATH. The prefix lies inside `home/`, so the runner's profile sha256, and with it the PF record, covers every installed byte. E0 installs nothing. |
| `runner.json`, `preflight.json`, `collect.json`, `hooks/` | The measured runner config, the PF config, the collector config and their host hooks. `runner.json` uses the workstation isolation policy itself, the JQS-07 strip globs, the suite's fixture markers and the stand-in GPU lock. Its `preflight` line names the current boot's PF record, so a new boot needs a new PF. |
| `probes/` | The probes of this ticket: the fixed-prefix task, the Code Mode probe arm and task, the stub endpoint, and the offline probes. |

```
node TO/profiles/profile.mjs check TO/profiles/E0 --host     # the manifest is current; the host binaries match their pins
node agentkit/src/cli.ts validate TO/profiles/profile-manifest.schema.json TO/profiles/E0/manifest.json
node agentkit/src/cli.ts preflight --profile TO/profiles/E0 --config TO/profiles/E0/runner.json --out TO/runs --id pf-E0-<date>
node agentkit/src/cli.ts run task --config TO/profiles/E0/runner.json --task <task.json> --arm TO/profiles/E0/arm.json --run-id <id> --cache-mode warm
```

A child arm (E1a and later) is a copy of this folder with its own `arm_id`, `parent_manifest` set to `E0/manifest.json@<sha256>`, and its changes listed in `mechanisms.added` / `removed`.

## Fixed prefix (OCO-05, M26)

**3,623 tokens.** That is the `prompt_total` of the first request of a fresh session, in the token ledger. OpenCode's `tokens.input` for the first message agrees. It includes the system prompt, the 8 tool schemas, the environment block and the 20-token probe prompt.

- **Workspace:** roadmap at N_BASE (`4f71b89`), under the runner, PF `pf-E0-2026-12-13` and the GPU lock.
- **Repeatable:** runs `oco1-prefix-2026-12-13-r1` and `-r2` gave 3,623 and 3,623 (0 % apart; the limit is 1 %).
- **Depends on the workspace:** the Code Mode probe's first request on Agentic OS was 3,096 tokens.
- **No warm reuse across runs:** r2 reused 0 of r1's tokens. OpenCode's environment block names the run's own workspace path, so no two runs share a byte-identical prefix, and llama.cpp's prompt cache cannot carry over between runs. Within a run it does: the probe's second request reused 5,369 of 5,400 tokens. This bears on warm-mode runs (MET-PRO-05) and on E1c, which cuts the prefix.

The repo config's comment claims a starting prompt of 13,401 tokens. That was another configuration (the global plugins, the Claude Code files and every tool), and it stays unqualified.

## OCO-06 answers

Each was established on OpenCode 2.4.5 on 2026-12-13. Evidence: `TO/runs/oco1-probes-2026-12-13/` (offline, no model) and the runs named.

1. **When do `tool_output` caps apply? (research.md §5 Q2)** **Before the model sees the result.** `probes/tool-output.sh` gives E0 a cap of 100 lines / 4,096 bytes, and the stub endpoint asks for a shell call printing 5,000 lines (23,893 bytes). The next request carried 103 lines, 578 bytes: lines 1–50, a marker `[lines 51-4950 of 5000 cut (23 KB); full output saved to <data>/opencode/shell/…]`, and lines 4951–5000. The stored part holds the same truncated text. The full output is kept in a file under the run's data folder. In E0 the model cannot read that file, since it is outside the workspace and `external_directory` is denied. E1b needs to know this: a capped model cannot recover what was cut.
2. **Does Code Mode (`execute`) work with Qwen3.8? (research.md §5 Q1)** **Yes**, in one probe. Two findings:
   - **E0 never has Code Mode.** OpenCode offers `execute` only to wrap MCP tools. With no MCP server, the tool list has no `execute` even when it is allowed. In run `oco1-codemode-2026-12-13-r1`, Qwen3.8 said so and made two parallel `read` calls instead.
   - **With an MCP server it works.** The probe arm adds a local MCP stdio server with one tool (`probes/codemode/home/mcp/probe-server.mjs`). In run `oco1-codemode-2026-12-13-r2`, Qwen3.8 made one `execute` call. Its JavaScript found the tool through the catalogue's `search()`, called it twice with `Promise.allSettled` and returned `{"c1":3,"c2":4,"sum":7}`, and the reply was `7`. It took 1,635 generated tokens to write that program.

   One probe is one success, not a reliability measure. E5 (Serena behind Code Mode) has to measure the failure rate.
3. **Which file wins when `opencode.json` and `opencode.jsonc` coexist? (C-4)** **Both are loaded and merged: `opencode.json` first, then `opencode.jsonc`, which wins on any key both set.** An agent defined in only one of them survives, and the shared agent takes the `.jsonc` description (`probes/config-precedence.sh`). For the owner's global folder, the `opencode.jsonc` settings override `opencode.json`'s where both set a key, and everything else is merged. E0 reads neither (PF item (a)).
4. **Can sampling be pinned? (MET-Q1)** **Yes,** per model, with `body`. Ticket 12 verified this on llama-server's `/slots` (`TO/experiments/c17/GATE.md`). Here, capture read the same values after the probe runs: temperature 0.6, top_p 0.95, top_k 20, min_p 0, seed 1234. `/slots` shows only the last request, which was the Code Mode probe's. That probe carries E0's `body` unchanged.

## OCO-Q1: graphify and the global commands

**Not part of E0.** Ticket 07's runs (2026-12-09, about 20:58–21:21) predate them. `plugins/graphify.js`, the graphify skill and the global commands were created on 2026-12-10, 16:47–16:51 (file birth times in `~/.config/opencode/`). The transcripts of `qwen38-r1…r3` use only `read`, `glob`, `shell`, `edit` and `write`. Graphify hygiene is measured as its own arm (E1d).

## Other findings

- **`opencode_worktree_remove` stays in the tool list** under E0's deny-all. It uses the `edit` permission with the worktree directory as its resource, and it removes only worktrees OpenCode itself recorded. E0 allows edit and creates no worktree, so a call can remove nothing: the scripted call failed with "the directory does not exist".
- **E0's tool list** is `edit`, `glob`, `grep`, `opencode_worktree_remove`, `read`, `shell`, `subagent` and `write`. The deny-all removes `webfetch`, `websearch`, `question` and `skill`.

## Departures from the spec's letter

- **OCO-04's prefix is `home/prefix/`, not `TO/profiles/<arm>/prefix/`.** The folder still belongs to the arm. It sits under `home/` so that the runner, which copies only `home/`, makes it available to the run, and so that the profile sha256 in the PF record covers it.
- **The manifest schema is `TO/profiles/profile-manifest.schema.json`.** OCO-03 names `agentkit/schema/manifest.schema.json`, but that file already holds the evidence-manifest schema. A profile manifest is roadmap's, not agentkit's: agentkit has no idea of an arm folder.
- **Two hashes.** `profile.sha256` is the hash the runner records and PF admits, and covers `home/` only. `tree_sha256` covers the whole folder, including `probes/` and `runner.json`. A change to a probe, or a new boot's PF line in `runner.json`, changes the tree but not what the agent runs with.
- **The hooks read AI's files directly.** `hooks/serving.sh` and `hooks/tokenize.sh` read `~/AI/profiles/local-qwen38.env`, the tokenizer binary and the model, as ticket 12's c17 hooks did. ADR 0006 asks for a versioned CLI contract between the repos. Until AI provides one, these hooks are the stand-in, like `gpu-lock.sh`. They fail closed: a missing file or an empty pin exits non-zero.
- **The network deny is the sandbox's, not the permission list's.** The allow-list includes `node *`, `python3 *` and `npx …`, which can run any code, including network calls. The `curl`, `wget` and `ssh` denies only catch the plain commands. Bubblewrap and the workstation policy refuse every connection except 127.0.0.1:8081: PF item (g) and the selftest's deny-connect probes.

## Rollback

Delete `TO/profiles/E0/` (OCO-NFR-01). The PF record and run evidence under `TO/runs/` stay, since evidence is not deleted.
