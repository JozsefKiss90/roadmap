# CFG-P0: practical feasibility baseline (programme reset, 2026-12-14)

**Practical feasibility only.** Not a formal arm: its results are not KEEP evidence and do not replace E0 or E0-S.

The agent runs exactly as in CFG-E0 (`home/` unchanged). The runner adds the two operational corrections:

1. **Dependencies before the agent (JQS-08).** The `deps` indexer runs `npm ci --offline` in the prototype, inside the policy sandbox, before the base snapshot. `node_modules` is in the base manifest and git-excluded, so it is never counted as an agent change.
2. **The AI GPU lock** (`~/AI/tools/gpu-lock.sh`, AI ticket 19) replaces the stand-in. Probes are served by the `llama-qwen38` unit (the token ledger reads its journal), stock or with a runtime drop-in from `TO/practical/serve.sh`, declared with `--own-unit`.

Probe runs evaluate with `TO/jarvis/gate-checks.practical.json` (G-H3 and G-H4; G-H5 reported unavailable). Child practical configs `P1`… copy this folder and change one thing each, listed in `profile.json` `mechanisms.added`.
