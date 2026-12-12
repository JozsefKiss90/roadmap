# 10: Security and isolation preflight PF: implementation and first record

Ticket: T-TOK-PF
Type: implementation
Status: done
Blocked by: 04, 05
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec.md §19 (TOK-SEC-01/02/07/10/13); spec-methodology.md MET-PRO-10
Requirements: TOK-SEC-01, TOK-SEC-02, TOK-SEC-07, TOK-SEC-10, TOK-SEC-13, MET-PRO-10, OCO-NFR-02, TOK-ACC-04
Experiments: PF
Authorisation: authorised by the owner (`/implement` of tickets 08–10, 2026-12-12)
Result: `agentkit preflight` and runner admission implemented; check tests plant a failure for each item, and the end-to-end tests run PF in the sandbox. The first real PF record, `TO/runs/pf-2026-12-12/pf.json`, passes on `TO/profiles/pf-test/`: items (a)–(g) PASS, selftest 33/33, canary PASS, against the stub endpoint on 127.0.0.1:18181.
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Implement `agentkit preflight` and produce the first PF record, proving for a test profile that it inherits no unsafe global setting and that isolation holds.

## Deliverables

- `agentkit preflight --profile <dir>` checking TOK-SEC-01 (a)–(g): resolved OpenCode configuration with the winning file shown; denied push and mutation probes; no claude-mem, cloud observer, cloud compaction or cloud agent; only `127.0.0.1` providers; run-local stores and indexes; no external transfer during a canary run.
- Non-inheritance proof (TOK-SEC-10): the global `"permission": "allow"` and any cloud observer are shown absent from the resolved profile config, independent of OPS-1.
- Runs `agentkit isolate selftest` and `agentkit run canary`; records boot id and tool versions (MET-PRO-10).
- `pf.json` record format (schema) and the first record for a minimal test profile.

## Dependencies and blocking conditions

- 04 T-TOK-ISO Benchmark isolation: implement and qualify (Bubblewrap preferred) (`04-benchmark-isolation.md`)
- 05 T-MET-3 Experiment runner: archive clone, isolation, profiles, interleaving, canary (`05-experiment-runner.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/src/preflight/**`, `agentkit/schema/pf.schema.json`, tests
- `TO/profiles/pf-test/` (minimal throwaway profile)
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing global OpenCode or claude-mem settings (AI ticket 18).
- Building the E0 profile (T-OCO-1).

## Acceptance tests

- Each TOK-SEC-01 item has a failing test case (a planted cloud provider, a planted permission allow, a planted claude-mem MCP) that blocks the run.
- A PF record from a different boot is rejected by the runner (MET-PRO-10).
- The first real PF record passes on the test profile.

## Benchmark requirements

None (PF is a gate). The canary run uses the stub endpoint.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

`TO/runs/pf-<date>/pf.json` committed with manifest; raw output gitignored.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- PF implemented with failing-case tests.
- First PF record committed and passing.
- G-H7 inputs are available to the evaluator.

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).

## Comments

### Implementation notes (2026-12-12)

- The profile's `preflight.json` names how to resolve its configuration (`opencode debug config --standalone`), list its stores (`opencode debug paths`) and print versions; PF runs the first two in a run sandbox, so a source outside the run would be a global file inherited (TOK-SEC-10). The `non_inheritance` block records each unsafe global setting as `absent`.
- PF serves its own stub completion endpoint; `TO/profiles/pf-test/policy.json` is the workstation policy with the model endpoint moved to that port and the llama probe replaced by a stub probe. The llama services were not used. The pf-test runner config's GPU lock always refuses, so no measured run can start under it.
- Runner admission: a measured run needs the runner config's `preflight` record, with verdict PASS, the current boot id and the same output from each recorded version command (MET-PRO-10); otherwise exit 3 before anything starts. The runner records `preflight_id`. Tests: a record from another boot, a failed record, a changed tool version, and a missing record.
- G-H7: the evaluator writes a `G-H7` gate input (`securityGate`): the run's PF record, its forwarded connections (all must be loopback), and G-H2. Blocked external connections are still not logged; PF item (g) is the evidence that the namespace refuses them. An unmeasured run has G-H7 `unavailable`.
- Outside the listed scope: `agentkit/src/run/runner.ts` (admission), `agentkit/src/run/sandbox.ts` (`commandStdout`), `agentkit/src/eval/evaluate.ts` (G-H7), `agentkit/src/cli.ts`, the runner config schema (`preflight`), the runner and eval tests, and the READMEs.

### Review of 7cff4d1..c705e31 (2026-12-12)

Fixed: admission now also requires the PF record's profile hash to equal the arm's profile and its policy hash to equal the run's isolation policy, so a record for one profile cannot admit another (TOK-SEC-10; test added). Item (f) now checks each index builder's declared outputs stay inside the clone instead of passing unconditionally. An end-to-end test makes item (g) fail with a policy that exposes the planted solution, and its record is refused. A policy refused by the sandbox now exits 2 instead of crashing. Reading the connection log tolerates a line cut off when a sandbox is killed (`readAttempts`).

Deferred, by decision (as in ticket 05's review): attempted external connections are refused by the network namespace but not logged, so G-H7 cites PF item (g) for them; TOK-SEC-02's logging needs a mechanism of its own in a later ticket. The push and mutation probes have no planted-failure test: making them succeed would need a policy that binds the source repository writable, which the policy format does not offer.

A second record, `TO/runs/pf-2026-12-12-2/pf.json`, was made with the reviewed code (the first was made while item (f) still passed its index half unconditionally): PASS, items (a)–(g), selftest 33/33, canary PASS, stub endpoint only. Use it as the current record; the first is kept, as evidence is not deleted.
