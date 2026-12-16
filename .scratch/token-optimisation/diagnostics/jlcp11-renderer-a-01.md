# Experiment A — renderer-a-01 — blocked at admission

2026-12-16. Owner-approved A only, stage 03, base
`57b50432d42946e838a9146d7e841a69ac04a9eb`. Controller `8804a417`,
operator window `d99459ec` / `c2731cf1`. No renderer task started.

The first admission stopped for Firefox before service startup. The owner
authorised one resume against the same deadline. The resumed admission verified
the packet, pins, same-boot PF `694b50db-5281-4a74-b553-5f853886ba59` and
effective sandbox config. The provider route then stopped at `canary mismatch`.
Admission `404d3c75-f4e9-4f8e-b1dc-b7ccdc95ff27`, runner ID
`jlcp-fc7bf404-e131-49b9-8c90-ed1b50f9d668`.

The check at `TO/practical/jlcp/dispatch.mjs:116` requires the returned model
to equal the requested ID, positive prompt usage and exactly one completion
token. The check runs before saving canary usage. The service journal shows
56 prompt tokens and one evaluation run in this window; these are timing
counters, not the response's authoritative usage. The failed field and actual
canary bill remain unknown. No task generation, edits, verification, correction,
evaluation, captures or candidate refs. This is neither a renderer failure nor
a task pass. M04, peak task context, G-H1/G-H2 and G-H5 are unavailable.

| Measurement | Result |
|---|---|
| Wall time including refusal, owner pause and cleanup | 106.57 s / 7,800 s |
| GPU lease | 15:24:00.471–15:24:12.860 UTC, released exit 0 |
| Task requests / reads / first edit | 0 / 0 / null |
| Task allowance left | 300,000 logical input, 16,000 generated, 2,700 s |
| Cleanup | Private home removed, override reset, service inactive, port free |
| Integrity | Panel and prototype inventories unchanged; frozen manifest passed |

Evidence relative to `~/.local/state/token-optimisation/`:

- `jlcp/window-renderer-a-01/` and `owner-resume/` — campaign, before inventories
  and window records. `serviceSeconds` measures elapsed time from the original
  window start through service readiness, including the owner pause.
- `jlcp/chain-renderer-a-01/checkpoint.json` and per-attempt report.
- `runs/jlcp-fc7bf404-e131-49b9-8c90-ed1b50f9d668/raw/gpu-lock.jsonl`.

**Recommendation:** instrument separate model and usage mismatch codes with
redacted evidence, test the cases offline, and review any changed pins before
requesting another A window. Do not waive identity or accounting checks. No B.

## Follow-up — 2026-12-16, two owner-approved one-token probes

The original response was not retained. Reproducing the same authenticated
canary directly against the pinned MTP service showed that llama.cpp returned
the exact pinned GGUF path, also its sole advertised model ID, rather than the
requested `local-qwen38`. Both probes reported 56 prompt tokens, one completion
token and one choice. The original alias-only equality check rejects that reply.

Dispatch now accepts only the configured ID or the exact pinned file identity
for canary and task replies. It emits the configured ID to the client and saves
redacted identity class, counts and elapsed time before validating the canary.
Model, prompt usage, completion usage and malformed response refusals are distinct.
The second live response passed the corrected validator. The complete gateway
was exercised offline with OpenCode and a stub, not with a live renderer.

Redacted results: `~/.local/state/token-optimisation/jlcp/canary-1797435662/`
(`diagnose/result.json`, `verify/result.json`). Both GPU releases and resets
exited zero. Service inactive, override removed, 8081 free, protected inventories
and frozen original unchanged. No retry; the original blocked verdict stands.
