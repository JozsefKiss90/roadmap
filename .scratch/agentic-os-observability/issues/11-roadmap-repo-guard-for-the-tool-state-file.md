# 11: Roadmap repo guard for the tool state file

**What to build:** A partner working in the roadmap repo cannot delete the matrix row of a tool that holds state. The graph generator gains one validation rule: it refuses a matrix that lacks an id the tool state file lists. This is the only ticket of the [Markdown Engine spec](../spec-markdown-engine.md) built in this repo (section "Roadmap repo", stories 47–49).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] With a tool state file that lists an id the matrix lacks, the graph generator fails, names each missing id and writes nothing.
- [x] A missing tool state file means no tool holds state, and the generator runs as before.
- [x] The rule reads only `id` and `status` of each entry and ignores keys it does not know.
- [x] A `version` the generator cannot read stops it with a clear message.
- [x] The graph JSON does not depend on the tool state file, and the committed-graph test passes unchanged.
- [x] The tool matrix CSV and the spreadsheet export gain no column.
- [x] The tool-discovery README lists the tool state file as generator-owned.
- [x] The four cases above are covered in the existing command-level tests of the graph generator.
