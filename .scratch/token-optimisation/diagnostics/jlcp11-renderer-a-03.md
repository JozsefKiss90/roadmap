# Experiment A — renderer-a-03 — task stopped by tool policy

2026-12-16. **Admission passed; first-pass task failed.** The controller
enforced the tool allowlist before releasing the first completion. No renderer
was produced. This is a bounded policy stop, not a budget exhaustion, a
pre-launch refusal or a verdict on renderer quality.

## Bindings

- Owner-approved A only, stage 03, base `57b50432d42946e838a9146d7e841a69ac04a9eb`.
- Controller `69e8c2ac`, window `5ed68faa`, rehearsal `a-readiness-69iGAW`.
- Fingerprint `7860e65afc5c922cefbdade4d581fc97ddf2088c2288a90b00e871b06d53eef9`.
- Task `344a66fe6251a674525a9e089424abc8c351d39e53d50bce5abe8dc6fa90f92e`.
- PF `694b50db-5281-4a74-b553-5f853886ba59`; admission `c29f4cc7-f725-4503-b82e-608a2218fe5e`.
- Attempt `jlcp-59b8261b-29bd-4a5c-a2e0-337ad7298292`. Original packet,
  session-switch cache, common guarded dispatch and allowlist, no B/C gates.

## Measurements

| Item | Result |
|---|---|
| Canary | Pinned file, length finish, 56 input / 1 generated, 371 ms |
| Task requests | 1 settled, 0 pending, 0 missing usage; gateway returned HTTP 400 to client |
| Logical input / generated | 16,767 / 980, including provider-counted reasoning; no separate reasoning count |
| Peak context | 17,747 |
| Reads / repeated ranges / tool bytes | 0 / 0 recorded (A does not deduplicate) / 0 |
| Compactions / summary tokens / time | 0 / 0 / 0 ms |
| First substantive edit | None |
| M04 / remaining runner | 31.965 s / 2,668.029 s |
| Remaining input / generated | 283,233 / 15,020; stopped, not a retry allowance |
| Controller setup / cleanup | 12.608 s including canary / 18 ms |
| Window through service readiness / cleanup / total | 9.931 s / 1.036 s / 63.872 s |
| GPU lease | 18:42:08.533–18:42:54.080 UTC, released exit 0 |
| Corrections / operator actions | 0 / 0 during task; owner closed Firefox before window |
| Verification / evaluation / capture | Not reached; no independent receipts or corrected result. G-H5 unavailable. |

`TO/practical/jlcp/gate.mjs:151` emits `denied tool` for an unrecognised
tool or a shell call outside its allowed form. The guard checks the entire
batch before release. The receipt cannot distinguish tool name, command syntax,
working directory or background options. The client-side 400 is the gateway
refusal; upstream generation already occurred and was charged.

Checkpoint snapshot `aedac27f5d7275d4a72a368225b1681dbc382c30a016e965cb0cbe82dc241556`
contains only the pre-existing palette, byte-identical to base. The four allowed
paths have no Git changes. No candidate ref or approval. The private home was
removed, service inactive, override removed and port free. Live panel, prototype
inventories and frozen original passed the final comparison.

Evidence under `~/.local/state/token-optimisation/`: `jlcp/window-renderer-a-03/`
(campaign, before inventory and window), `jlcp/chain-renderer-a-03/` (checkpoint,
request digest, snapshot and attempt report), and `runs/<attempt>/raw/`.

**Recommendation:** stop for owner review. Before comparing B, exercise allowed
and denied shell forms offline and record a redacted reason category for refused
calls. Keep the allowlist intact. The first call failed before the A/B progress
checkpoint could differentiate the variants. No retry or B was started.
