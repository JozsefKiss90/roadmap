# Experiment A — renderer-a-02 — blocked before task launch

2026-12-16. Owner-approved fresh A, stage 03, base
`57b50432d42946e838a9146d7e841a69ac04a9eb`, controller `682a16ba`,
operator window `a605c14f`. Fingerprint
`fb07a710160acde51ed11e133ff780be6b169170c123a47f503d4cb10d1d8819`.
Fresh historical rehearsal `a-readiness-LGXiin` passed. Same-boot preflight
`694b50db-5281-4a74-b553-5f853886ba59` was admitted against the current arm,
policy and tools. Original A packet, session-switch cache, no progress gate.

Admission `ef8c1911-23fd-4d8c-abcf-46f48f21d8ff` stopped with
`concurrent or premature dispatch`. The first live canary returned the exact
pinned model file and valid usage. The gateway rejected another incoming request
before task launch. Its guard combines busy, closed-phase and prior-failure
conditions; it records neither the individual condition nor the rejected route.
The evidence cannot distinguish overlap from a follow-up after the canary.
No evidence establishes a duplicate upstream generation.

| Measurement | Result |
|---|---|
| Operator window | 30.85 s including cleanup; 10.08 s to service readiness |
| GPU lease | 18:27:12.973–18:27:25.451 UTC, released exit 0 |
| Canary | `pinned-file`, 56 input / 1 generated, 371 ms |
| Renderer | Not launched; task request ledger empty, no pending request |
| Task input / generated / missing usage | 0 / 0 / 0 |
| Reads / tool bytes / compactions / corrections | 0 / 0 / 0 / 0 |
| First edit / M04 / peak task context | None / unavailable / unavailable |
| Remaining task budget | 300,000 input, 16,000 generated, 2,700 s |
| Verification / evaluation / capture | Not reached; no candidate or gate verdicts; G-H5 unavailable |
| Cleanup | Private home removed, override removed, service inactive, port free |
| Integrity | Protected inventories and frozen original unchanged; no candidate refs |

Evidence under `~/.local/state/token-optimisation/`: `jlcp/window-renderer-a-02/`,
`jlcp/chain-renderer-a-02/checkpoint.json` and
`runs/jlcp-63475c8e-cc90-4bc4-aaef-469ed9b94236/raw/`.
Logs: `.scratch/.logs/renderer-a-02-20261216-192655.log` and
`.scratch/.logs/a02-receipts-20261216-192737.log`.

**Stop for owner review.** Reproduce the one-token canary ending in an offline
OpenCode fixture, including length-limited replies. Record the rejection phase,
busy flag and allowlisted route class without prompts or credentials. Keep the
one-request admission guard. This refusal does not measure renderer performance.
