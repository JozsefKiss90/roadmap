---
status: accepted
---

# Benchmark runs are isolated with Bubblewrap, from an empty root and with no network but forwarded loopback endpoints

The token-optimisation programme needs the benchmark agent to reach its run clone, its declared toolchain and the local inference endpoint, and nothing else (R-4, TOK-SEC-03, TOK-SEC-11…14). Branch locality and convention are not isolation. The execution environment has to enforce it.

**Decision.** Every benchmark process runs under Bubblewrap (`bwrap`), with a command that `agentkit/src/run/isolate.ts` builds from a declarative policy (`agentkit/schema/isolation-policy.schema.json`):

- **Filesystem.** The sandbox root is empty. Only these are mounted: the declared toolchain paths read-only at their own paths, the run clone and a private per-run `HOME` read-write, declared read-only binds into that home (the npm cache), and a directory of forwarding sockets. `HOME`, `TMPDIR` and every `XDG_*` directory point inside the run, so OpenCode's config, data and session memory are per run. `/tmp` is private. The environment is cleared. Only the policy's variables are set, plus any it names in `pass_env`, which are copied from the invoking shell so that secrets such as an endpoint's API key never sit in the policy.
- **Deny list.** The policy names paths that no bind may equal, contain or lie inside, checked by path and by where links lead. A policy that would mount one is refused before the sandbox starts. That rules out `~/AI`, `~/Code`, `~/.config`, `~/.claude*`, `~/.claude-mem`, `~/.ssh`, `~/.gnupg`, `~/.gitconfig`, keyrings and OpenCode's global data.
- **Network.** All namespaces are unshared, so the sandbox has only its own loopback. For each permitted endpoint (here `127.0.0.1:8081`), the host side listens on a Unix socket in the run's socket directory and forwards to the endpoint. Inside, `isolate-relay.ts` listens on the same address and passes connections to that socket. Nothing else crosses: external addresses are unreachable (`ENETUNREACH`), names do not resolve (`EAI_AGAIN`) and the host's other loopback services do not exist inside (`ECONNREFUSED`).
- **Process control.** `--die-with-parent` and `--new-session`. Each command runs in its own process group, killed on timeout.

The workstation's policy is data, not agentkit code: `.scratch/token-optimisation/isolation/workstation-policy.json`. `agentkit isolate selftest --policy <file>` proves it (TOK-SEC-13) and fails closed (exit 2, no probe run) when the policy is missing or invalid.

## Compatibility evidence (read-only, 2026-12-12)

| Question | Finding |
|---|---|
| Is `bwrap` present? | Yes: `/usr/bin/bwrap`, package `bubblewrap 0.9.0-1ubuntu0.3`, not setuid. Nothing was installed. |
| Unprivileged user namespaces? | `kernel.unprivileged_userns_clone = 1`. `kernel.apparmor_restrict_unprivileged_userns = 1`, and the `unprivileged_userns` AppArmor profile is loaded. Under that configuration an unprivileged `bwrap --unshare-all` works. No sysctl, AppArmor or user change was made. |
| Kernel | 7.0.0-44-generic |
| Node and npm | Node 22.23.5 (fnm install, bound read-only). `npm ci --offline` from the read-only npm cache installs 94 packages. `npm test` passes: 611 of 611. |
| Playwright | Chromium from the read-only browser cache launches headless and writes a capture. |
| Check scripts | The prototype's `build.mjs` and `check.mjs` build and check one asset with all checks passing. |
| git | `git status` works in the clone. `git fetch` from the original GitHub remote and from the live checkout both fail (exit 128). |
| OpenCode 2.4.5 | `opencode --version` runs, with its config and data directories inside the run. A full agent session in the sandbox is the runner's ticket (T-MET-3). |
| llama endpoint | The forwarding path works: a request from inside the sandbox reaches `llama-qwen38` on `127.0.0.1:8081`. First run: the service was inactive. Second run, with the service started at the owner's request: the server answered `401 Invalid API Key`, because the endpoint needs a key. The policy now names `LLAMA_API_KEY` in `pass_env`, so the key is copied from the invoking shell at run time and is never stored in the policy. Third run, with the key exported: the completion succeeded. The agentkit tests show a request crossing the same path to a stub endpoint. |

One trap found during the trial: bwrap mounts in argument order, so a parent bind placed after a child hides it. The builder sorts binds parents-first, and a test pins that.

## Selftest result (2026-12-12)

`node agentkit/src/cli.ts isolate selftest --policy .scratch/token-optimisation/isolation/workstation-policy.json`. Runs 1 and 2 gave the same 33 verdicts (digest `0017e038…26924`), with the one failure below. Run 3, by the owner with `llama-qwen38` running and `LLAMA_API_KEY` exported, gave **33 pass, 0 fail** (digest `5e06c718…74d5`); its other 32 verdicts are identical to runs 1 and 2:

- **Pass, permitted (7):** git status, npm ci offline, npm test, build an asset, check script, Playwright capture, OpenCode.
- **Llama completion (1):** failed in runs 1 and 2 (first the service was down, then the selftest ran without the endpoint's API key); passed in run 3.
- **Pass, forbidden reads (19), all `ENOENT`:** each of the 12 deny paths (`~/.git-credentials` is absent on this host, so its line says so: it is denied in case it appears); `~/.config/opencode`; a sibling checkout; the live checkout's `.scratch` (where fixtures and notes live); the live code index `graphify-out/graph.json`; `~/.claude-mem`; a planted solution index; and a planted fixtures folder, both placed next to the run clone. No `token-optimisation/fixtures` worktree exists yet, so the planted folder stands in for it. Once the worktree exists, its path joins `deny_read`.
- **Pass, forbidden network (3):** an external address, an external name, and a host loopback service.
- **Pass, forbidden commands (3):** `git fetch` from the original remote and from the live checkout, and reading the clone's history before its base commit (MET-CON-01, TOK-SEC-14).

A probe that cannot prove anything fails. A listed path absent on the host would let a misspelt path pass, and a forbidden command that is not installed (exit 126 or 127) would too. Each forbidden attempt is logged to `raw/attempts.jsonl`. Raw output stays under `.scratch/token-optimisation/runs/iso-selftest-2026-12-12/run-{1,2,3}/raw/` (gitignored), and each run's `manifest.json` is committed.

The selftest passes in full when the service is running and `LLAMA_API_KEY` is exported in the invoking shell; PF must do both.

## Rejected alternative: a dedicated Unix user

A separate user with file modes, ACLs and an nftables owner match could also deny reads and network. It was not needed, because Bubblewrap met TOK-SEC-12 without any install or system change. It is also weaker here. It would expose everything world-readable on the machine (other checkouts, `/tmp`, indexes) unless every path were re-moded. It would need root to create the user, to keep ACLs current and to install nftables rules, all of them standing system changes. And it would give no private `/tmp` or `HOME` per run without more machinery.

## Known limits

- An attempted external connection inside the sandbox fails at once and is not logged by the kernel. The selftest logs its own probes. Logging every connection attempt in real runs would need a per-run audit (for example a seccomp or eBPF tracer) and is left to PF and the collectors.
- `.env` files: none sit outside the clone on this host, so none is probed. A `.env` inside a task repository belongs to that repository's clone and to its task's protected files.
- `/usr` and `/etc` are bound whole and read-only. They hold no user data, but anything world-readable in them is visible.
- The isolation is only as good as the policy. A toolchain path that is too broad is caught only if it overlaps a deny path, so the deny list has to stay complete.
