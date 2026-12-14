# Jarvis Local Coding Profile v1 (practical, 2026-12-14)

**This is a practical feasibility profile, not a formal arm.** The owner accepted it as a practical milestone on 2026-12-14; nothing here is a formal qualification. Results, the disposition table and rollback are in `TO/practical/RESULTS.md`.

- **Agent:** CFG-P2, which is CFG-E0 plus `compaction.background: false` (ticket 57).
- **Runner:** the P0 corrections: dependencies prepared before the agent, and the AI GPU lock (tickets 49 and 56, AI 19).
- **Serving:** Qwen3.8 27B with native MTP (`--spec-type draft-mtp`; AI 12 and 13) and the AI profile's host-RAM prompt cache (AI 08).
- **Evaluation:** `TO/jarvis/gate-checks.practical.json` (gate checks version 2, with `generated_outputs`). G-H5 is reported as unavailable.

## Invocation

Run these from the roadmap repo root. Close Firefox and Chrome first: the AI GPU lock refuses to start while either is running.

```sh
TO/practical/serve.sh --spec-type draft-mtp                  # start llama-qwen38 with native MTP (runtime drop-in)
TO/practical/probe.sh TO/profiles/JLCP1 <task-id> <run-id>   # run, evaluate, capture, record; appends to probes.tsv
TO/practical/serve.sh --reset                                # afterwards: remove the drop-in and stop the unit
```

Add `full` as a fourth argument to `probe.sh` to include G-H5. That adds about 27 minutes of CPU per run.

For an unattended batch, write one `probe.sh` argument line per run into a file and run `TO/practical/queue.sh <file>`. It waits while a browser is open, and it stops near the deadline set in `~/.local/state/token-optimisation/practical/deadline`.

Records go to `~/.local/state/token-optimisation/runs/<run-id>/` and `~/.local/state/token-optimisation/practical/`.

## Rollback

- **Serving:** `TO/practical/serve.sh --reset`. Nothing under `~/AI` or `~/.config` changes.
- **Agent:** use `TO/profiles/P0` (E0 plus the corrections) or CFG-E0.
- **Evaluation:** remove `generated_outputs` from the gate-checks file. G-H2 then counts every protected-file change as a violation, as before.
