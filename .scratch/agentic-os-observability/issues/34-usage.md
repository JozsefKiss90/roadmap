# 34: Usage

**What to build:** The Usage panel in the lower row shows token burn per plan, per model and per machine from local logs, with no paid API. See the [Jarvis spec](../spec-jarvis.md), the Usage rows under "What is copied from FounderOS" and "Read-only routes", stories 54, 55 and 59.

**Blocked by:** 24

**Status:** done

- [x] The line parsers and the summary are copied from FounderOS with the MIT notice. The payload builder is rewritten without the database and auth. The push route, its readings, the legacy UI and the sample data are left behind.
- [x] The lane rules are reviewed and rewritten for this machine.
- [x] A read-only GET route returns burn per plan, per model and per machine from local agent transcripts and from Ollama's status on the loopback address. A plan no source reported reads "not reported", never zero.
- [x] Each source path is a setting with an environment-variable override. A missing path gives an answer that says so, not an error.
- [x] The 60-second cache, stale-while-refresh and per-file offsets are kept.
- [x] Route tests with fixture transcripts, including a plan no source reported and a missing path. A test compares the fixture folders before and after to show the route writes nothing.
- [x] Playwright: the panel on fixture transcripts and with its source missing. Alfa passes.

**Build notes:** Built on branch `ticket-34` of the Agentic OS repo (`c5777a8`), merged into `jarvis-34-38`, review fixes in `6ef02ea`. `GET /api/usage` (`?range=7|30`) reads Claude Code transcripts (`AGENTIC_OS_CLAUDE_PROJECTS_DIR`, default `~/.claude/projects`), Codex sessions (`AGENTIC_OS_CODEX_SESSIONS_DIR`) and Ollama's status (`AGENTIC_OS_OLLAMA_URL`, asked only on loopback); machine name `AGENTIC_OS_USAGE_MACHINE`. The reader is `engine/read/agent-transcripts.ts`. A missing source answers `state: 'missing'`. Owner-confirm: the four lanes (memory observer, subagents, headless and SDK runs, interactive sessions); Codex reader kept; Ollama always "not reported" (no token counts); the panel shows 7 days with no toggle; `totalBurn` is null when no plan reported.
