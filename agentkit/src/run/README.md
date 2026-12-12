# run

The experiment runner and run recorder (empty until T-MET-3), and benchmark isolation.

Stage: incubation.

## Isolation (TOK-SEC-11…14, ADR 0007)

- `isolate.ts` validates an isolation policy (`schema/isolation-policy.schema.json`) and builds the Bubblewrap arguments for one run. The sandbox root is empty. It mounts the toolchain read-only, the run clone and a private home read-write, and a socket directory for the permitted loopback endpoints. A policy that would mount a denied path, or a path that does not exist, is refused. The environment is cleared. Variables named in `pass_env` (such as an endpoint's API key) are copied from the invoking shell at run time, so secrets never sit in the policy.
- `isolate-relay.ts` runs first inside the sandbox. It carries each permitted endpoint across the network namespace through a Unix socket.
- `isolate-selftest.ts` is `agentkit isolate selftest --policy <file> [--out <dir>] [--keep]`. It makes a run clone (MET-CON-01) and plants a solution index and a fixtures folder beside it. Each permitted capability must work, and each deny path, listed path, planted file, address and forbidden command must fail. Forbidden attempts are logged to `raw/attempts.jsonl`. A missing or invalid policy fails closed with exit 2.

The policy for a particular machine is the consumer's data, never part of agentkit.
