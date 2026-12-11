# Research: easy token wins for OpenCode on the Jarvis network panel

## 1. Question, date, method

**Question.** Which tools and methods from the Agentic OS tool matrix can be dropped into OpenCode v2.4.5 sessions on this repo, with little setup, to cut tokens for Qwen3.8 27B (~128K, ~1,000 tok/s prefill), Qwen3-Coder 30B-A3B (32K) and DeepSeek V4.1 Flash Free (OpenCode Zen)? What repeatable method finds more?

**Date.** 2026-12-09.

**Method.**
- Primary sources only: each project's GitHub README or docs, fetched with `gh api repos/OWNER/REPO/readme` and `gh api repos/OWNER/REPO` (stars, licence, last push) on 2026-12-09.
- OpenCode facts come from the v2 docs source (`services/site/src/docs/content/*.mdx` in `anomalyco/opencode`, branch `dev`), which is what opencode.ai/docs serves. Each URL below returned HTTP 200 on the same day.
- Local checks were read-only: `opencode --version` (2.4.5), `opencode stats --help`, `opencode session export --help`, a listing of `~/.config/opencode/` and the skill directories OpenCode scans.
- Vendor numbers are labelled **vendor claim**. Anything I could not confirm is marked **UNVERIFIED**.
- Nothing was installed or configured.

**What already exists in the repo** (from the earlier attempt; not judged here):
- `.opencode/opencode.jsonc`: compaction tuned (`buffer` 35%, `keep` 8,000), several tools denied. Its comment records a measured drop in the starting prompt from 13,401 to 5,874 tokens with `OPENCODE_DISABLE_CLAUDE_CODE=1` plus the denies. I did not re-measure this.
- `.opencode/agents/` (brief, fixer, review), `.opencode/commands/`, `.opencode/skills/` (quiet-run, ticket-session), and a root `AGENTS.md` with graphify-first and quiet-run rules.
- Global: `~/.config/opencode/plugins/claude-mem.js` and a `claude-mem` MCP entry. claude-mem is therefore already wired into OpenCode.

## 2. Ranked shortlist

Ordering: likely saving per minute of setup, for this repo and these models.

| # | Tool / method | Cluster | How it plugs into OpenCode | Setup | Mechanism | Evidence | Licence, last push | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | Cap tool output: `tool_output.max_lines` / `max_bytes` | 2A OpenCode | Config key | Minutes | The default keeps up to 2,000 lines / 50 KiB per tool result, about 12K tokens and over a third of Coder's 32K window. A lower cap shortens every result. The shell tool keeps the full output in a managed file. | [config#output](https://opencode.ai/docs/config), [tools](https://opencode.ai/docs/tools) | MIT, 2026-12-09 | **Adopt now** |
| 2 | Route compaction summaries to DeepSeek Flash: `agents.compaction.model` | 2A OpenCode | Config key | Minutes | The summary is written by another model, not by the slow local 27B. Saves prefill time, not tokens. | [compaction#model](https://opencode.ai/docs/compaction) | MIT | **Adopt now**, if cloud is acceptable for summaries (AGENTS.md already lets repo code go to the cloud model) |
| 3 | Fewer advertised skills | 1A Skills | `OPENCODE_DISABLE_CLAUDE_CODE=1` (already set), `metadata.opencode/autoinvoke: false` per skill, keep `.opencode/skills` small | Minutes | Every advertised skill costs about 100 tokens of metadata per request. OpenCode also scans `~/.claude/skills` (51 dirs here) and `.claude/skills` (56 dirs here) unless disabled. | [skills](https://opencode.ai/docs/skills), [instructions](https://opencode.ai/docs/instructions), [Agent Skills spec](https://github.com/agentskills/agentskills/blob/main/docs/specification.mdx) | Apache-2.0 (spec) | **Adopt now** (largely done; keep it that way) |
| 4 | Graphify query budget and ignore list | 4A | `.graphifyrc` `query_budget=` / `--budget N`; `.graphifyignore` | Minutes | `graphify query` returns 2,000 tokens by default. The graph has 11,686 nodes, including skill docs, so results include noise (e.g. `impeccable/reference/optimize.md` for a Jarvis query). | [graphify README](https://github.com/Graphify-Labs/graphify) | Apache-2.0, 2026-12-09 | **Adopt now** |
| 5 | Measure with `opencode stats` + CodeBurn | 6F | Built-in CLI; CodeBurn reads OpenCode's SQLite | Minutes | Gives a before/after number for every other row | [cli/commands#stats](https://opencode.ai/docs/cli/commands), [CodeBurn OpenCode provider](https://github.com/getagentseal/codeburn/blob/main/docs/providers/opencode.md) | MIT, 2026-12-09 | **Adopt now** |
| 6 | Chisle | 4F | `npx chisle --only opencode`: global AGENTS.md ruleset, skills, and a v2 plugin on `ctx.tool.hook("execute.after")` | Minutes | Head/tail elision, dedup and RTK-style command filters on `shell`, `grep`, `glob`, `webfetch` output. Also terse-prose and YAGNI-code rules. | Vendor claim: 61–88% of baseline cost on one task, Claude models only ([README](https://github.com/JayPokale/Chisle), [INSTALL](https://github.com/JayPokale/Chisle/blob/main/INSTALL.md)) | MIT, 2026-12-09 | **Trial** (first choice for tool output) |
| 7 | context-mode | 4F | `opencode plugin add context-mode` (native plugin, MCP and skills) | Minutes | Runs commands, reads and fetches in a sandbox, indexes output in SQLite FTS5, and returns only the part asked for | Vendor claim: median 99.4% fewer output bytes on 36 rows ≥10 KB; hooks tested on OpenCode with a local test model ([README](https://github.com/mksglu/context-mode)) | Elastic-2.0 (source-available), 2026-12-09 | **Trial** (alternative to 6; do not run both) |
| 8 | Headroom proxy | 4F | `headroom wrap opencode`, or a proxy in front of llama.cpp (`--openai-api-url`) | About an hour | Compresses tool, log, JSON and code content in each request before it reaches the model. Runs locally and keeps originals for retrieval. | Vendor claim: 21–57% fewer input tokens on four agent scenarios, little on prose ([README](https://github.com/headroomlabs-ai/headroom#proof-measured-token-savings)) | Apache-2.0, 2026-12-09 | **Trial** after 6 or 7 |
| 9 | CodeGraph | 4A | `codegraph install` writes OpenCode 2's `mcp.servers.codegraph` with `codemode: false` | Minutes to install; index per repo | One `codegraph_explore` call returns symbols, source and call paths in place of grep-and-read | Vendor claim: 62% fewer tokens, 88% fewer tool calls, but about 80% more context left resident afterwards ([README](https://github.com/colbymchenry/codegraph#why-codegraph)) | MIT, 2026-12-09; telemetry on by default | **Trial** on Qwen3.8 only; not for the 32K Coder |
| 9b | xerj (added 2026-12-11) | 4C | MCP stdio server (`xerj mcp`); README lists OpenCode as "tested" | Minutes to install; `xerj autoindex <folder>` per repo | BM25, vector or hybrid search over code (tree-sitter) and docs; returns passages in place of grep-and-read. `--embed-mode lexical` runs offline with no embedding model | Vendor claim: 2.7× fewer output tokens than a grep-driven agent (26,477 → 9,982), same 16/16 solved, 8 tasks; gain shrinks when the model already knows the code ([README](https://github.com/xerj-org/xerj)) | Apache-2.0 engine, but the Query-1 model in release binaries is proprietary; v1.0.0-rc.101; 2026-12-11 | **Trial**, alternative to 9 (do not run both). Measure resident context on the Coder |
| 10 | claude-mem (already installed) | 4E | OpenCode plugin + MCP, already in `~/.config/opencode` | Done | Session-start index of past observations, with details fetched on demand | [README](https://github.com/thedotmack/claude-mem) | Apache-2.0, 2026-12-09 | **Keep, then measure.** Observer provider is `claude`; an OpenAI-compatible provider exists |
| 11 | Defuddle | 3A | CLI via the shell (`npx defuddle parse <url> --markdown`) | Minutes | Main content only, as Markdown, for research reads | [README](https://github.com/kepano/defuddle) | MIT, 2026-11-21 | **Adopt now** for research |
| 12 | Repomix `--compress` / `--token-count-tree` | 4F | CLI or `repomix --mcp` | Minutes | Tree-sitter skeleton packs for one-shot DeepSeek reviews; a token tree that shows fat files | [README](https://github.com/yamadashy/repomix) | MIT, 2026-12-06 | **Later** (handy for building context packs) |
| 13 | RTK | 4F | `rtk init -g --opencode` (plugin; documented for 1.18.29+) | Minutes | Rewrites common dev commands to compact output | Vendor claim: 60–90% on common commands ([README](https://github.com/rtk-ai/rtk)) | Apache-2.0, 2026-12-09 | **Later**: Chisle copies its filters; v2 support UNVERIFIED |
| 14 | TokenEconomizer | 7B | Plugin file symlinked into `~/.config/opencode/plugins/` (experimental) | Minutes | Prunes unused tools, guards failure loops, adds micro-skills | Vendor claim: 18.4–30.9% lower mean cost on SWE-Bench; OpenCode tested only on 1.19.5 and 2.2.0 ([README](https://github.com/microsoft/TokenEconomizer)) | MIT, 2026-12-01 | **Later** |

**Rejected or parked** (reasons in section 3): LCM-X, Floorplan, TypeScript LSP, mcporter, claude-code-transcripts, AutoHarness, Superpowers, Ruler, LightRAG, Graphiti, LlamaIndex, Qdrant, mem0, Letta, Cognee, basic-memory, Agent Beacon, Jina Reader, Firecrawl, Crawl4AI, GPT Researcher, Magnitude (added 2026-12-11: an inference engine that would replace llama-server; it makes no token claims and changes model serving, which is outside this effort).

**One rule across 6, 7, 8 and 13.** All four shrink tool output. Stacking them makes the savings hard to attribute and risks double elision. Trial one at a time with the method in section 4.

## 3. Findings by cluster

### 2A OpenCode itself: the cheapest wins

OpenCode v2 has several token controls that need no extra tool.

- **Tool output cap.** `tool_output: { max_lines, max_bytes }` sets how much of each tool result is kept. Defaults are 2,000 lines and 51,200 bytes ([config](https://opencode.ai/docs/config), "Output"). `read` pages at 2,000 lines / 50 KiB. Large shell output "is shortened and the complete output is retained in a managed file" ([tools](https://opencode.ai/docs/tools)). At about 4 bytes per token, the default allows roughly 12.8K tokens per result. That is 39% of the Coder's 32K window. A cap of a few hundred lines fits these windows better. Whether the cap applies before or after the model sees the result is not spelled out (**UNVERIFIED**; test it).
- **Compaction.** It runs on by default and keeps about 15,000 recent tokens beside the summary. `buffer` defaults to 15% (at least 16K) ([compaction](https://opencode.ai/docs/compaction)). The repo config already sets `keep` 8,000 and `buffer` 35%. Two further points from the docs:
  - `agents.compaction.model` lets another model write summaries. Pointing it at DeepSeek V4.1 Flash Free takes summary prefill off the slow local 27B. This saves time, not tokens.
  - "Compaction cannot create room when a request is mostly fixed instructions and tool schemas." The fixed prefix (AGENTS.md, skills, tool schemas) has to stay small. Compaction will not rescue it.
- **Background compaction** pre-writes summaries. An unused summary "still costs tokens" ([compaction](https://opencode.ai/docs/compaction)). The repo sets `background: false`, which suits a slow local model.
- **MCP Code Mode** is the v2 default. MCP tools are grouped behind the `execute` tool. Only if `execute` is denied are the tools "listed as direct tools, each with its full definition in every request" ([tools#execute](https://opencode.ai/docs/tools), [mcp-servers](https://opencode.ai/docs/mcp-servers)). So OpenCode already does what mcporter offers. Open question: can Qwen3-Coder and Qwen3.8 write Code Mode JavaScript reliably?
- **Subagents** run "with fresh context in their own child sessions" and report back ([agents#modes](https://opencode.ai/docs/agents)). Sending searches and log reading to a subagent keeps their raw output out of the parent window. The repo already has `brief`, `fixer` and `review` agents.
- **Plugins.** v2 hooks are the equivalent of PreToolUse and PostToolUse: `ctx.tool.hook("execute.before" | "execute.after")`, `ctx.shell.hook("create.before")`, and `ctx.session.hook("context")`, which can edit system text, messages and tools just before each model call. There is also a `compaction` hook ([build/plugins/server](https://opencode.ai/docs/build/plugins/server), "Hooks"). Plugins load from `.opencode/plugins/` or `~/.config/opencode/plugins/` ([plugins](https://opencode.ai/docs/plugins)). A home-made 30-line `execute.after` trimmer is a fallback if Chisle disappoints.
- **Instructions.** `AGENTS.md` wins over `CLAUDE.md` in the same directory. `OPENCODE_DISABLE_CLAUDE_CODE=1` skips every `CLAUDE.md` and the `.claude` skills ([instructions](https://opencode.ai/docs/instructions)).
- **No LSP in v2.** "V2 accepts and preserves `lsp` configuration, but it does not run language servers, expose LSP tools, or produce LSP diagnostics" ([migrate-v1](https://opencode.ai/docs/migrate-v1)). The built-in TypeScript LSP candidate is therefore **rejected** for 2.4.5. Use `tsc --noEmit` through the quiet-run wrapper.

### 1A–1F Extension primitives

| Item | OpenCode fit | Finding | Verdict |
|---|---|---|---|
| Agent Skills spec | Native `skill` tool | Progressive disclosure: about 100 tokens of metadata per skill at startup, body under 5,000 tokens when loaded, resources on demand ([spec](https://github.com/agentskills/agentskills/blob/main/docs/specification.mdx)). OpenCode scans `~/.config/opencode/skills`, `~/.claude/skills`, `~/.agents/skills`, `.opencode/skills`, `.claude/skills` and `.agents/skills`, and hides a skill with `metadata.opencode/autoinvoke: false` ([skills](https://opencode.ai/docs/skills)). Here, 107 `.claude` skill directories would add roughly 10K tokens per request. That matches the recorded 7.5K saving from the disable flag. | Adopt: keep the advertised set to the 2–5 skills a Jarvis session needs |
| mattpocock/skills | `npx skills@latest add mattpocock/skills -a opencode` ([README](https://github.com/mattpocock/skills)) | Process skills, not token tools. The repo already has its own copies under `.claude/skills` | No change |
| Ponytail | AGENTS.md or skill ([README](https://github.com/DietrichGebert/ponytail)) | Vendor claim: −45% tokens, −53% code. Chisle says its code rules started from Ponytail, and its own bench puts Ponytail at 102–104% of baseline cost on one task ([Chisle](https://github.com/JayPokale/Chisle)). MIT, 2026-11-22 | Use Chisle or Ponytail, not both. Chisle first, because it adds output compression |
| andrej-karpathy-skills | One CLAUDE.md ([repo](https://github.com/multica-ai/andrej-karpathy-skills)) | No licence; last push 2026-04-20. Behaviour rules, no measured saving | Reject (licence; no saving data) |
| Superpowers | v2 plugin (`plugins: ["superpowers@git+…"]`) ([OpenCode guide](https://github.com/obra/superpowers/blob/main/docs/README.opencode.md)) | Registers a full skills methodology plus a bootstrap. That adds fixed context rather than removing it. Size not measured (**UNVERIFIED**) | Reject for token goals |
| addyosmani/agent-skills | Copy to `.opencode/skills/` ([README](https://github.com/addyosmani/agent-skills)) | Engineering-practice skills; no token mechanism | No change |
| Ruler | Writes rules for many agents, OpenCode included ([README](https://github.com/intellectronica/ruler)) | Useful only for syncing rules across several harnesses. No saving | Reject for now |
| mcporter | Imports OpenCode MCP config; CLI calls ([README](https://github.com/openclaw/mcporter)) | Its point is to keep MCP schemas out of context. OpenCode v2 Code Mode already does that by default | Reject (redundant); revisit if Code Mode fails on local models |
| AGENTS.md | Native | The existing root AGENTS.md is short and task-focused. Chisle would append a global block to `~/.config/opencode/AGENTS.md`, which costs tokens on every request (size **UNVERIFIED**; Chisle's repo AGENTS.md is 357 words) | Keep short; measure the Chisle block before keeping it |

### 4F Context assembly and compression

- **Chisle** ([README](https://github.com/JayPokale/Chisle), [INSTALL](https://github.com/JayPokale/Chisle/blob/main/INSTALL.md), [usage](https://github.com/JayPokale/Chisle/blob/main/docs/usage.md)). MIT, 1,347 stars, pushed 2026-12-09.
  - OpenCode v2 gets a directory plugin `chisle/index.js` that uses `ctx.tool.hook("execute.after")`. It elides oversized output from `bash`/`shell`, `grep`, `glob`, `webfetch`, `websearch` and `list`.
  - It never touches `read`, `edit`, `write` or `patch`, so exact-match edits stay safe.
  - Knobs: `CHISLE_COMPRESS_MAX_CHARS=8000` (also the final OpenCode bound), `HEAD_LINES=60`, `TAIL_LINES=40`, `CHISLE_COMPRESS=0` to switch off.
  - The installer writes globally (`~/.config/opencode`), not per repo. It also appends an always-on ruleset to the global AGENTS.md. OpenCode gets no live toggle.
  - Its benchmarks used Claude models only. Effect on Qwen is unknown.
  - No cloud key needed. Setup takes minutes. Overlap: it replaces the repo's `scripts/q` quiet-run habit only for direct shell calls.
- **context-mode** ([README](https://github.com/mksglu/context-mode)). Elastic-2.0 (source-available; free to use, including at work), 35,338 stars, pushed 2026-12-09.
  - Install with `opencode plugin add context-mode`. The plugin adds hooks, an MCP server and skills.
  - Its maintainers ran OpenCode's real binary "with a clean temp home and a local test model".
  - Mechanism: the sandbox (`ctx_execute`, `ctx_batch`) and the SQLite FTS5 index (`ctx_index`, `ctx_search`) keep raw output out of the window. Nine tools in total.
  - Vendor claim: median 99.4% fewer bytes on rows ≥10 KB; 98.8% over a full debug session.
  - Risks for small models: the agent must choose to search the index. The nine tool schemas add fixed cost (likely behind Code Mode; **UNVERIFIED**).
  - Everything stays local. A paid hosted Gateway exists but is separate.
  - Overlap: claude-mem (session memory) and graphify (code search) only partly.
- **Headroom** ([README](https://github.com/headroomlabs-ai/headroom)). Apache-2.0, 81,799 stars, pushed 2026-12-09.
  - Forms: library, proxy, `headroom wrap opencode`, MCP server (`headroom_compress`, `headroom_retrieve`, `headroom_stats`).
  - By default `wrap` sends OpenAI-compatible traffic to api.openai.com. For a self-hosted gateway, pass `--openai-api-url`. Pointing it at llama.cpp `:8080` / `:8081` should work, but I have not checked it (**UNVERIFIED**).
  - Compression runs locally; no key is needed.
  - Vendor claim: 21–57% fewer input tokens on four scenarios; 90%+ on repeated JSON and log lines; little on prose; under 1 ms latency.
  - With 1,000 tok/s prefill, 20K fewer tokens is about 20 s saved on an uncached turn. Its `CacheAligner` aims to keep prefixes stable; how this interacts with llama.cpp's prompt cache is **UNVERIFIED**.
  - Setup: about an hour (Python 3.13 via `uv`, plus a proxy service). It also has `headroom learn`, which mines failed sessions into AGENTS.md (OpenCode support **UNVERIFIED**).
- **Repomix** ([README](https://github.com/yamadashy/repomix)). MIT, pushed 2026-12-06.
  - `--compress` keeps Tree-sitter skeletons. `--include` narrows to globs. `--token-count-tree N` lists files with N or more tokens. `--mcp` runs it as an MCP server.
  - Best use here: build a one-shot pack of `.scratch/jarvis-network-panel-design/prototype/src` for a DeepSeek review, and find fat files. No OpenCode mention.
- **Context7** ([README](https://github.com/upstash/context7)). MIT. `npx ctx7 … --opencode` sets up a CLI+skill or an MCP. An API key is "recommended" for higher rate limits. It works as a remote MCP under Code Mode. AGENTS.md already says to look up library APIs. Keep it; no new saving.
- **LCM-X** ([README](https://github.com/electricsheephq/lcm-x)). MIT. It is a Hermes context engine, with a separate Claude Code adapter and a read-only Claude Code server. There is no OpenCode adapter. **Reject.**
- **Context packs** (pattern). The repo already does this. Tickets start from `issues/NN.brief.md` (AGENTS.md, `ticket-session` skill). Possible additions: the brief's file list from `graphify query`, line ranges rather than files, and `repomix --compress --include` for the brief's files only. No new tool needed.

### 4A Code intelligence

- **Graphify** (in use; [README](https://github.com/Graphify-Labs/graphify)). Apache-2.0.
  - `graphify install --platform opencode` writes AGENTS.md guidance; OpenCode has no hook nudge.
  - Easy wins: set `query_budget` in `.graphifyrc` (default 2,000), or pass `--budget 800` on the Coder model.
  - Add a `.graphifyignore` for `.claude/skills/` and other non-Jarvis docs. The graph holds 11,686 nodes, and a Jarvis query surfaced skill-reference nodes.
  - `demote_docs` controls doc ranking. Rebuild cost after ignoring: AST-only, no API.
- **CodeGraph** ([README](https://github.com/colbymchenry/codegraph)). MIT, 79,951 stars, pushed 2026-12-09.
  - Native OpenCode support: `codegraph install` writes `mcp.servers.codegraph` with `codemode: false` and a marker section in AGENTS.md.
  - It is 100% local, Rust-based, and keeps the index in sync with a file watcher.
  - It exposes one tool, `codegraph_explore`.
  - Vendor claim: 62% fewer tokens, 44% cheaper, file reads cut to zero (Claude Opus, 7 repos).
  - The vendor also says responses leave "about 80% more retrieval context resident" (67K against 18K on VS Code), and warns users of small windows. **Not for the 32K Coder.** Worth a trial on Qwen3.8 for "how does X reach Y" questions.
  - It overlaps graphify. Run one or the other per session.
  - Telemetry is on by default; `codegraph telemetry off` or `DO_NOT_TRACK=1` turns it off.
- **xerj** (added 2026-12-11; [README](https://github.com/xerj-org/xerj)). Matrix cluster 4C, admission gate: mcp-auditor review. Apache-2.0 engine, 26,962 stars, pushed 2026-12-11, release line v1.0.0-rc.101.
  - A single Rust binary: search engine plus MCP server (`xerj mcp`). `xerj autoindex` creates one index per dataset and parses code with tree-sitter. Its API is Elasticsearch-compatible.
  - Why it fits here: the vendor's saving is in *output* tokens (2.7×, 26,477 → 9,982; users report "roughly 5x"). Output is the slow side on Qwen3.8 (about 30 tok/s generation against about 1,000 tok/s prefill). Benchmarks used cloud models; the effect on Qwen is **UNVERIFIED**.
  - Unlike LightRAG and Qdrant (rejected below), it needs no separate service or embedding model: the built-in all-MiniLM-L6-v2 runs on CPU (about 90 MB), and `--embed-mode lexical` runs with none.
  - Risks:
    - It is still a pre-1.0 release candidate.
    - The release binaries include the proprietary Query-1 model; building from source with cargo avoids it.
    - It installs with `curl | sh`.
    - `--insecure` turns off TLS and auth, making every caller a superuser. Never use it; the default bind is 127.0.0.1.
    - How much context its results leave resident is unknown. That is CodeGraph's problem on the 32K Coder, so measure it.
  - It overlaps graphify (structure), CodeGraph (search slot) and context-mode's FTS5 index (tool output). Trial it in place of CodeGraph, not alongside it.
- **Serena** (installed; [README](https://github.com/oraios/serena)). Licence reported as `NOASSERTION` by the GitHub API (exact licence **UNVERIFIED**), pushed 2026-12-04.
  - An MCP server with LSP-backed symbol tools and symbolic edits ("much more token-efficient", vendor claim, unquantified).
  - OpenCode v2 has no LSP of its own, so Serena is the only way to get find-references and symbol edits here.
  - Cost: a large tool set (behind Code Mode by default) and language-server start-up.
  - Verdict: **later**. Trial only if Code Mode works with the local models, and on Qwen3.8.
- **Floorplan** ([README](https://github.com/haydenschmitty/floorplan)). Its own comparison table says it runs in Claude Code and Codex only. It draws human-facing maps. **Reject.**
- **TypeScript LSP.** Not available in OpenCode v2 (see 2A). **Reject**; use `tsc --noEmit`.

### 4E Agent memory

- **claude-mem** ([README](https://github.com/thedotmack/claude-mem)). Apache-2.0, pushed 2026-12-09.
  - Supports OpenCode 1.3.4+ including v2 (`npx claude-mem install --ide opencode`). Locally it is already installed: `~/.config/opencode/plugins/claude-mem.js` plus a `claude-mem` MCP entry.
  - Mechanism: an observer agent writes observations. Each session opens with a compact index; details come on demand.
  - Local settings show `CLAUDE_MEM_PROVIDER` = `claude`. OpenCode sessions are therefore summarised by Claude, which costs cloud tokens and sends session content to Anthropic. An OpenAI-compatible provider exists (`CLAUDE_MEM_OPENAI_COMPAT_BASE_URL`, `…_MODEL`). So does `CLAUDE_MEM_PROVIDER_BY_SOURCE`, which could route OpenCode sessions to the local model or DeepSeek. Exact behaviour is **UNVERIFIED**.
  - The repo config denies its MCP tools (recorded at about 840 tokens per turn) except in the brief agent.
  - Verdict: keep. Measure the size of its session-start index in OpenCode, and decide whether the observer provider should change.
- **mem0** ([README](https://github.com/mem0ai/mem0)), **Letta** ([README](https://github.com/letta-ai/letta)), **Cognee** ([README](https://github.com/topoteretes/cognee)). All Apache-2.0. Memory platforms that need an LLM and embeddings to extract memories, plus a service to run. None ships an OpenCode plugin in its README (mem0 offers skills that teach building with mem0). Overkill next to claude-mem. **Reject.**
- **basic-memory** ([README](https://github.com/basicmachines-co/basic-memory)). AGPL-3.0, MCP, Markdown notes. No OpenCode mention. Overlaps claude-mem and the repo's `.scratch` issue files. **Reject.**
- **Agent Beacon** ([README](https://github.com/Asymptote-Labs/agent-beacon)). MIT. Captures OpenCode sessions through a plugin and polling, with a local dashboard and token usage. Interactive setup preselects Beacon Cloud; Local is an opt-out. The knowledge layer is aimed at cloud review. **Later**: a possible cross-harness session archive, not a token saver today.
- **MEMORY.md / search past sessions.** OpenCode keeps sessions (`opencode session list`, `session export`). The repo's auto-memory and issue comments already cover this. No new tool needed.
- Found during discovery, not evaluated: [tickernelz/opencode-mem](https://github.com/tickernelz/opencode-mem) (MIT, 1,928 stars, OpenCode plugin with a local vector DB).

### 4B/4C RAG and retrieval (brief)

LightRAG ([README](https://github.com/HKUDS/LightRAG), MIT), Graphiti ([README](https://github.com/getzep/graphiti), Apache-2.0), LlamaIndex, and Qdrant with [mcp-server-qdrant](https://github.com/qdrant/mcp-server-qdrant) (Apache-2.0) all need an embedding model, an index build and a running service. None mentions OpenCode. For one repo of this size, graphify (structure), `grep` (exact text) and context-mode's SQLite FTS5/BM25 index (tool output) already cover retrieval. **Reject all as overkill.** A BM25 baseline arrives for free with context-mode.

### 2A/2C Other harnesses (brief; ideas only)

- **Pi** ([README](https://github.com/earendil-works/pi), MIT): a minimal toolkit with no subagents or plan mode by design. The lesson for OpenCode is to deny unused tools, which the repo config already does.
- **Archon** ([README](https://github.com/coleam00/Archon), MIT): YAML deterministic workflows. The lesson is to script fixed steps (build, test, capture) rather than let the model plan them. The repo's `scripts/q` and commands already do this.
- **TokenEconomizer**'s tool-pruning idea (drop tools unused over 10 prompts or 5 sessions; [README](https://github.com/microsoft/TokenEconomizer)) can be done by hand with `opencode stats --tools` plus permission denies.
- Goose, Crush, Mercury Agent, DeepSeek Harness: **not researched** (time spent on the deep clusters).

### 7B/7C Session mining (brief)

- **TokenEconomizer**: experimental on OpenCode (tested 1.19.5 and 2.2.0, not the 2.x TUI). It needs no API key of its own. The loop-guard judge calls a model; which model it uses under OpenCode with local providers is **UNVERIFIED**. **Later.**
- **AutoHarness** ([README](https://github.com/tigerless-labs/autoharness)): "Today it runs on Claude Code." **Reject.**
- **claude-code-transcripts** ([README](https://github.com/simonw/claude-code-transcripts)): Claude Code only; last push 2026-02-12. Use `opencode session export <id> --sanitize` instead. **Reject.**
- **skill-creator pattern**: turn a repeated session pattern into a small skill with a tight description. The repo already does this (`quiet-run`, `ticket-session`).

### 6F Cost tracking

- **`opencode stats`** (built in; [cli/commands#stats](https://opencode.ai/docs/cli/commands)). Flags confirmed locally: `--days`, `--project .`, `--models`, `--tools` (tool reliability), `--cost` ("cost and token details"), `--full`, `--json`. This is the primary measure.
- **`opencode session export <id>`** exports session JSON. Whether per-message token counts are included is **UNVERIFIED** from OpenCode docs. CodeBurn's provider notes say OpenCode 2.x writes `session_v2` and `session_message` rows into `~/.local/share/opencode/opencode.db`, and that assistant rows "carry `model`, `cost` and `tokens` inline" ([CodeBurn OpenCode doc](https://github.com/getagentseal/codeburn/blob/main/docs/providers/opencode.md)).
- **CodeBurn** ([README](https://github.com/getagentseal/codeburn)). MIT, pushed 2026-12-09. Covers OpenCode, including v2 SQLite, and reads the measured tokens. `codeburn optimize` lists waste such as re-read files, unused MCP servers and long instruction files. It reads `~/.claude/` config; whether it reads OpenCode config is **UNVERIFIED**. Local models have no price, so expect token counts with `unpriced` cost. **Adopt** for per-session and per-model token views.
- **ccusage** ([OpenCode guide](https://github.com/ccusage/ccusage/blob/main/docs/guide/opencode/index.md)). `ccusage opencode daily` is beta and reads file-based `storage/message/…` JSON. Reading OpenCode 2.x SQLite is **UNVERIFIED**. **Later.**
- Found during discovery: [slkiser/opencode-quota](https://github.com/slkiser/opencode-quota) (MIT, OpenCode token-usage plugin, "zero context window pollution"). Not evaluated.

### 3A/3C Research and discovery tools (brief)

- **Defuddle** ([README](https://github.com/kepano/defuddle)). MIT. `npx defuddle parse <url>` runs locally and returns the main content as Markdown. **Adopt** for research reads. OpenCode's `webfetch` already returns Markdown and shortens large pages ([tools](https://opencode.ai/docs/tools)); Defuddle strips page chrome first.
- **Jina Reader** ([README](https://github.com/jina-ai/reader)). Apache-2.0. A hosted `r.jina.ai/` prefix; anonymous use is the most rate-limited; it can be self-hosted. **Later** (cloud).
- **Firecrawl, Crawl4AI, SearXNG, last30days, GPT Researcher**: not checked in depth. They are crawlers or research services, heavier than Defuddle plus `webfetch`. **Later.**

## 4. A repeatable discovery method

### Where to look

| Source | Query or path | Why |
|---|---|---|
| GitHub topic search | `gh search repos --topic opencode-plugin --sort stars --limit 30` | Native OpenCode plugins (this found opencode-mem and opencode-quota) |
| GitHub keyword search | `gh search repos "token" "opencode" --sort updated`; `"context window" plugin`; `"tool output" compress`; `"fewer tokens"` | New compression and context tools |
| Code search for OpenCode v2 hooks | `gh search code 'ctx.tool.hook("execute.after"'` | Plugins that already hook OpenCode v2 tool output |
| Prior-art tables in good projects | Chisle "Prior art & what stacks with it" ([usage.md](https://github.com/JayPokale/Chisle/blob/main/docs/usage.md)); context-mode comparison table | Each good tool names its neighbours (this found RTK and token-optimizer-mcp) |
| Catalogues | [awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers) (MIT, active), [awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) (active), [awesome-claude-skills](https://github.com/travisvn/awesome-claude-skills) (no licence, last push 2026-04-28: stale) | Broad sweeps; grep the README for `token`, `context`, `compress`, `opencode` |
| MCP Registry | [modelcontextprotocol/registry](https://github.com/modelcontextprotocol/registry) | Canonical `server.json` entries (Headroom publishes one) |
| Skills index | `npx skills@latest find <term>` (the installer mattpocock/skills uses; search behaviour **UNVERIFIED**) | Skill packs for OpenCode |
| The matrix itself | The matrix's planned `/repo-hunter` (find) and `/repo-triage` (score) skills | Turn this method into those two skills |

### Triage: five gates, in order

A candidate that fails a gate stops there.

1. **OpenCode v2 today.** Is there a documented OpenCode v2 path (plugin `setup`, `opencode plugin add`, `mcp.servers`, a skill, or plain AGENTS.md text)? "OpenCode 1.x only" or "Claude Code only" means stop.
2. **Local-model safe.** Does it work with no cloud key and with OpenAI-compatible providers? Does it depend on the model choosing a new tool? Small models skip tools, so a hook that works without the model's help scores higher.
3. **Fixed cost.** How many tokens does it add to every request (rules text, tool schemas, session-start injection)? Measure this first, since it is paid on every turn.
4. **Licence and activity.** OSI licence or a clear source-available grant, a push in the last 60 days, and opt-out telemetry. Use `gh api repos/O/R --jq '.license.spdx_id,.pushed_at'`.
5. **Measurable saving.** Does the vendor publish a reproducible benchmark? Can you reproduce the saving on one Jarvis ticket with the protocol below? Label vendor numbers as claims until then.

Record each candidate as one row with the columns used in the section 2 table.

### Measuring a candidate's saving in OpenCode

1. **Pick a fixed task.** Use one real Jarvis ticket brief, the same model and the same starting commit (`git stash` or a worktree per run).
2. **Baseline.** Run the task 3 times: `opencode run --model local-qwen38/qwen38-27b "<brief prompt>"` ([cli/commands](https://opencode.ai/docs/cli/commands)). Then capture:
   - `opencode stats --project . --days 0 --cost --tools --json > base.json`
   - the session IDs from `opencode session list --format json`
   - per-turn tokens, from `opencode session export <id>` or CodeBurn (`codeburn` reads the `tokens` fields in OpenCode's SQLite).
3. **Candidate.** Enable one tool only. Repeat the 3 runs and capture the same three things.
4. **Compare these figures:**
   - total input tokens
   - peak context size before compaction (or the number of compactions)
   - turns and tool calls
   - wall-clock time (this is prefill-bound on the 27B)
   - ticket pass or fail on the repo's measured-fact tests
   - the fixed prefix: tokens of the first request in a fresh session
5. **Use tool-native counters as a cross-check only:** context-mode `ctx_stats`, Headroom `headroom savings`, RTK `rtk gain`, Chisle's ledger. They count bytes kept out, not model tokens.
6. **Keep or drop.** Keep a tool if median input tokens fall at least 15% with no fall in pass rate. Write the result into the ticket under `## Comments`.

## 5. Open questions

1. Can Qwen3-Coder 30B-A3B and Qwen3.8 27B use OpenCode's Code Mode (`execute`, JavaScript over the MCP catalogue) reliably? If not, every MCP server has to be listed directly, at full schema cost, or be dropped.
2. Is `tool_output.max_*` applied before the model sees the result, or only on storage? Test with a 5,000-line `cat`.
3. Does `opencode session export` include per-message token counts, or only the SQLite rows CodeBurn reads?
4. Headroom in front of llama.cpp: does compression keep the prefix byte-stable, so llama.cpp's prompt cache still hits? A cache miss on the 27B costs more than the tokens saved.
5. Is claude-mem's session-start index cheap enough for the 32K Coder? Should its observer use the local model or DeepSeek rather than Claude, given the rule that nothing from `~/.config` goes to the cloud?
6. How many tokens does Chisle's global AGENTS.md block add, and does terse-prose guidance help or hurt Qwen's tool calling?
7. Does RTK's OpenCode plugin (documented for 1.18.29+) load on 2.4.5?
8. Goose, Crush, Mercury Agent and DeepSeek Harness were not researched. Do any of them hold a technique missing above?
