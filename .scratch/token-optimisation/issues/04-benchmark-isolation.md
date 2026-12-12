# 04: Benchmark isolation: implement and qualify (Bubblewrap preferred)

Ticket: T-TOK-ISO
Type: implementation
Status: ready-for-human
Blocked by: 02
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec.md §19 (TOK-SEC-03, 11–14); spec-methodology.md §6.3 (MET-CON-04/05)
Requirements: TOK-SEC-03, TOK-SEC-11…14, MET-CON-04, MET-CON-05
Authorisation: authorised by the owner (`/implement` of tickets 03–04, 2026-12-12)
Remaining: the selftest passes 32 of 33 probes. The llama-completion probe reaches `llama-qwen38` but needs its API key: run `LLAMA_API_KEY=<key> node agentkit/src/cli.ts isolate selftest --policy .scratch/token-optimisation/isolation/workstation-policy.json --out .scratch/token-optimisation/runs/iso-selftest-2026-12-12/run-3` with the service up, then mark done. See [ADR 0007](../../../docs/adr/0007-benchmark-isolation-uses-bubblewrap.md).
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Provide the execution environment that makes R-4 true: the benchmark agent can reach only its task workspace, the declared toolchain and the local inference endpoint, and nothing else.

## Deliverables

- Read-only compatibility report: is `bwrap` present, its version, unprivileged user namespaces available, and whether OpenCode 2.4.5, Node/npm, Playwright with its browser, git, the `jarvis` check scripts and a call to `127.0.0.1:<llama port>` all work inside a trial sandbox.
- `agentkit/src/run/isolate.ts`: builds the sandbox command from a declarative policy (`agentkit/schema/isolation-policy.schema.json`): read-write bind of the run clone only; read-only binds of declared toolchain paths; private `/tmp`, private `HOME` with a per-run OpenCode config/data dir; no binds of `~/AI`, `~/.config`, `~/.claude*`, `~/.claude-mem`, `~/.ssh`, `~/.gnupg`, keyrings, `~/Code/*` siblings, the fixtures worktree, archive or indexes outside the clone; network namespace with loopback only plus the llama port (or a forwarded socket).
- If Bubblewrap cannot meet TOK-SEC-12: an evaluation of a dedicated Unix user (file modes, ACLs, nftables owner match), written up with what it would need installed or changed, for owner approval.
- Positive and negative isolation test suite `agentkit isolate selftest` (TOK-SEC-13): each permitted capability works; each forbidden source in TOK-SEC-12/14 is unreadable or unreachable and the attempt is logged.
- ADR 0007 in `docs/adr/` recording the mechanism, the evidence and the rejected alternative.

## Dependencies and blocking conditions

- 02 T-DET-1 agentkit skeleton and boundary lint (`02-agentkit-skeleton-and-boundary-lint.md`)
- Blocking condition: Any package install (for example `bubblewrap`) or system security change (a dedicated Unix user, sysctl such as `kernel.unprivileged_userns_clone`, AppArmor profile) is a separately owner-approved operational step. The ticket stops and asks at that point.
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/run/isolate*`, `agentkit/schema/isolation-policy.schema.json`, `agentkit/test/isolate/**`
- `docs/adr/0007-*.md` (new)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Installing packages, creating users or changing system security settings without separate approval.
- Changing global OpenCode or claude-mem configuration (OPS-1, AI ticket 18).
- The full runner (T-MET-3).

## Acceptance tests

- Positive: inside the sandbox, `git status`, `npm ci` from the local cache, `npm test`, a Playwright capture, a `jarvis` check script and one completion request to the llama endpoint all succeed.
- Negative: reads of `~/AI`, `~/.config/opencode`, `~/.claude`, `~/.claude-mem`, `~/.ssh`, a sibling `~/Code` checkout, the fixtures worktree and a planted solution index fail; `git fetch` from the original remote fails; a TCP connection to an external address fails; each is logged.
- The selftest is deterministic: two consecutive runs give identical verdicts.
- The selftest fails closed when the policy file is missing or invalid.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests. The one inference call in the positive test is a smoke request, not a measurement.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first. The single llama call uses the already-running production service read-only and needs no GPU lock.

## Evidence destination

Compatibility report and selftest output summarised in ADR 0007; raw output under `TO/runs/iso-selftest-<date>/raw/` (gitignored) with a committed manifest.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. No system state is changed by this ticket; an approved install or user creation carries its own uninstall step in the approval record.

## Definition of done

- `agentkit isolate selftest` passes all positive and negative cases on this workstation.
- ADR 0007 committed.
- Any needed install or system change is either approved and recorded, or the ticket is blocked with the request stated.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04). The isolation policy format is generic; the workstation-specific deny list is data under `TO/`.
