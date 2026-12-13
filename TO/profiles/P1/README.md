# CFG-P1 (practical feasibility, 2026-12-14)

CFG-P0 plus one change in `home/.config/opencode/opencode.json`: `tool_output` = `{"max_lines": 250, "max_bytes": 12288}`. native tool-output cap: tool_output max_lines 250, max_bytes 12288 (about 3K tokens), applied before the model sees a shell result (OCO-06 Q1). The cut part is saved outside the workspace and is not readable by the agent.

Practical feasibility only, not a formal arm.
