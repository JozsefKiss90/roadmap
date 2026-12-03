# 34: Usage

**What to build:** The Usage panel in the lower row shows token burn per plan, per model and per machine from local logs, with no paid API. See the [Jarvis spec](../spec-jarvis.md), the Usage rows under "What is copied from FounderOS" and "Read-only routes", stories 54, 55 and 59.

**Blocked by:** 24

**Status:** ready-for-agent

- [ ] The line parsers and the summary are copied from FounderOS with the MIT notice. The payload builder is rewritten without the database and auth. The push route, its readings, the legacy UI and the sample data are left behind.
- [ ] The lane rules are reviewed and rewritten for this machine.
- [ ] A read-only GET route returns burn per plan, per model and per machine from local agent transcripts and from Ollama's status on the loopback address. A plan no source reported reads "not reported", never zero.
- [ ] Each source path is a setting with an environment-variable override. A missing path gives an answer that says so, not an error.
- [ ] The 60-second cache, stale-while-refresh and per-file offsets are kept.
- [ ] Route tests with fixture transcripts, including a plan no source reported and a missing path. A test compares the fixture folders before and after to show the route writes nothing.
- [ ] Playwright: the panel on fixture transcripts and with its source missing. Alfa passes.
