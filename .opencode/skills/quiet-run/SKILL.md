---
name: quiet-run
description: Use whenever you run a build, test, typecheck, check script, capture or any command with long output. Keeps logs out of the context window.
---

# Quiet run

Run every build, test, check or capture as:

```
scripts/q <label> -- <command...>
```

Example: `scripts/q check-meta -- npm --prefix .scratch/jarvis-network-panel-design/prototype run check:meta`

It prints at most ~40 lines: PASS or FAIL, the duration, the log path and, on failure, the matching error lines with their log line numbers. It exits with the command's exit code.

- Trust PASS. Don't open the log after a pass.
- On FAIL, read only the lines you need: `sed -n 1800,1830p .scratch/.logs/<file>.log`.
- Never `cat` a log, and never rerun a command without `scripts/q` to "see more".
- A long fix loop belongs to the `fixer` subagent, so the parent session never sees the logs.
