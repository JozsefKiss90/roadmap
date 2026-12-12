# Phase 0: source inventory and reconciliation

Status: draft for owner review (2026-12-12). Read-only investigation; nothing was installed, configured, built or committed.
Programme brief: `~/Code/prompt.md` (the multi-repository token-efficiency programme). Next document: `phase-1-repository-allocation.md`.

Labels: **FACT** (read from a pinned source), **CORRECTION** (the brief's assumption differs from the source), **GAP** (missing source), **RISK** (security or governance finding), **UNVERIFIED**.

---

## 1. Repository inventory (pinned)

| Repository | Local checkout | Branch @ commit | Tree | Current responsibility | Relevance |
|---|---|---|---|---|---|
| AI (`JozsefKiss90/AI`) | `~/AI` | default @ `a6883a8` | `artifacts/ts-qwen-roadmap/PLAN.md` modified; `.scratch/token-optimisation/research.md` untracked (identical copy of the roadmap file) | Workstation qualification, pinned llama.cpp runtime, model profiles, launcher, user services, benchmark harnesses and GATE evidence (tickets 01–10) | Inference baseline, measurement harnesses, speculative decoding, resource admission |
| roadmap (`JozsefKiss90/roadmap`) | `~/Code/roadmap` | `jarvis-panel-11-20` @ `e8acf93` | clean | Tool matrix (`tool-discovery/`, authoritative matrix input), Jarvis network panel prototype, `.scratch/<effort>/` specs and issues, ADRs 0001–0005, GLOSSARY, repo-level OpenCode config | Jarvis workload, tool taxonomy, existing token-optimisation pieces |
| roadmap worktree | `~/Code/roadmap-opencode` | `opencode-feature` @ `b20c1f1` (110 behind) | untracked `.agents/skills/`, generated `.opencode/commands/` | Experiment: skills mirrored as OpenCode commands | Skill-advertisement cost (E1); otherwise stale |
| Agentic OS | `~/Code/agentic-os` (`main` @ `533a25c`); worktree `~/Code/agentic-os-int` | `jarvis-34-38` @ `6ef02ea` (39 ahead of `main`, unmerged) | clean | Markdown Engine (schemas, lint, generate, promote/retire/presence, sync-matrix, export-state), generated vault, read-only Jarvis routes | Lifecycle, evidence and attestation; no runtime |
| TS | `~/Code/TS` | not pinned; only `MISSION.md` read | — | Teaching workspace building a "Hermes Spec-to-Evidence Loop" | Possible host for generic loop/verification code; **not yet assessed** |
| FounderOS | `~/Code/FounderOS` | not pinned | — | Business app (SQLite, AI Gateway chat); Agentic OS borrows its UI kit and readers under MIT | Not a host for agentic-engineering tooling |
| gold_backtest, sen2sr-lite-common-bean | — | — | — | Unrelated domains | None |

GitHub remotes were not queried in the first pass. Agentic OS was recorded as having no git remote; that is superseded by §6 (addendum, 2026-12-12).

## 2. Authoritative sources by domain

| Domain | Authority | Superseded or non-authoritative |
|---|---|---|
| Workstation and serving | `~/AI/artifacts/local-model-setup/SPEC.md`, then `OPERATIONS.md`, `profiles/*.env`, `tools/llama-launch.sh`, `benchmarks/*/GATE.md` | `Hermes_OS_Local_AI_Workstation_Specification_EN.md` (v1.0, 2026-11-01, "proposed"; names Qwen3.5 challengers): history only |
| Local-model tickets | `~/AI/.scratch/local-model-setup/issues/01–10` | — |
| Tool taxonomy | `roadmap/tool-discovery/tool-matrix.csv` (876 rows × 25 cols) + `clusters.json`, `needs.json`, `overlaps.json`, `vocabulary.json` | `Agentic OS tool matrix.xlsx` is an export; edits there are lost |
| Jarvis behaviour | `roadmap/.scratch/jarvis-network-panel-design/spec.md` + `specs/retro-futuristic-cyberspace-redesign.md` (rev 3) | `specs/superseded/`, tickets 21–31 (wontfix) |
| Jarvis rules for agents | `roadmap/AGENTS.md` (hard rules) | — |
| Agentic OS architecture | `agentic-os/README.md`, `docs/adr/0001`, `engine/schema/*.ts`; specs in `roadmap/.scratch/agentic-os-observability/{spec-markdown-engine.md, spec-jarvis.md, map.md}` | Hermes OS architecture (distinct per GLOSSARY) |
| Ticketing | `roadmap/docs/agents/issue-tracker.md`, `triage-labels.md`; AI ticket format (`NN-slug.md`, `**Status:**`, GATE.md) | — |
| Token-optimisation research | `roadmap/.scratch/token-optimisation/research.md` (2026-12-09, updated 2026-12-11) | — |

## 3. Measured baseline (control candidate)

| Resource | Value | Source | Note |
|---|---|---|---|
| CPU | Ryzen 9 9950X, 16C/32T; llama.cpp uses 16 threads by default | qwen38 `server.log:21` | FACT |
| GPU | Radeon AI PRO R9700, 32,624 MiB; now `Vulkan1` (was `Vulkan0` before the 2026-12-11 boot) | `profiles/local-qwen38.env:13-16` | CORRECTION (device index) |
| RAM | 128 GB; 122–123 GiB usable; speed never read | PLAN, OPERATIONS | GAP: RAM speed (`dmidecode`) |
| Runtime | llama.cpp **b13070** (`b40e0def70e2…`), Vulkan prebuilt, tarball sha256 `eb214273…bfee8` | `benchmarks/2026-12-08-runtime-b13070/GATE.md` | FACT |
| Model | Qwen3.8-27B UD-Q4_K_M, `unsloth/Qwen3.8-27B-GGUF@4af51b35`, sha256 `1bce504d…c529`; arch `qwen35`: 64 layers = 16 full attention + 48 linear attention | `models/MANIFEST.md:9` | CORRECTION: dense, but hybrid attention; cache reuse goes through checkpoints |
| Context | 131072, f16 KV (8 GiB at 128K); `-np 1 -fa on -ngl 99 -fit off --jinja` | profile; `tools/llama-launch.sh:128-133` | FACT |
| Host prompt cache | `--cache-ram 32768` MiB: a cap, per process, lost on restart or service switch | profile `:30`; OPERATIONS §6.1b | FACT |
| Sampling | none set on the server; harnesses send temperature 0; OpenCode's sampling UNVERIFIED | — | GAP: pin per run |
| Reasoning | chat template preserves reasoning by default | `server.log:23` | Reasoning tokens count as output |
| Prefill | 1027 (pp2048) / 997 (pp8192) at depth 0; **live 830 at ~20K, 707 at 118K** | llama-bench.md; ram-helper and ram-kv GATEs; `long-context.json` | CORRECTION: ~1,000 t/s is depth 0 only |
| Decode | 32.0 at depth 0; **live 29.1 at ~20K, 22.9 at 118K** | same | CORRECTION |
| AFK step | median 21.4 s (20K warm prefix, +3.5K in / 500 out) | ram-kv GATE | Reference workload for contention gates |
| Cache switch | 1.04 s warm return to a 60K session vs 70 s cold | OPERATIONS | Session-switch experiments matter |
| VRAM | reserve 4,096 MiB; launcher refuses (exit 4) when weights + KV + 1,024 MiB > free − reserve; peak 24,887 MiB at 117.7K | profile `:20-23`; qwen38 GATE | FACT |
| RAM admission | "all servers' RSS plus every `--cache-ram` cap stays ≤ 96 GiB, leaving ≥ 25 GiB of the 123 GiB" | `OPERATIONS.md:90`; ticket 08:31 | FACT; matches brief §13 |
| Coder (secondary profile) | Qwen3-Coder-30B-A3B Q4_K_M, **64K** (was 32K), port 8080, `Conflicts=` with qwen38; tg 175 t/s bench, 64–96 live | `profiles/local-coder.env` | CORRECTION: research.md still says 32K |
| OpenCode | v2.4.5; ticket 06 qualified the coder at 32K on an agentic-os clone @`533a25c`; ticket 07 added Qwen3.8 (same fix quality, better tests, 3.2× wall time) | `benchmarks/2026-12-08-opencode-qualification/` | FACT |

**Inference-time proxy.** At live 20K-depth rates one generated token costs about 830 / 29 ≈ **29** uncached input tokens (not 31); at 118K, 707 / 22.9 ≈ 31. The methodology must take rates from the run's own depth bucket, not one constant.

**Prompt distribution (journal, 2026-12-11).** Median 21,377, p90 79,627, max 92,283 tokens; none over 100K. Ticket 09 (256K) stays deferred.

### Ticket 08 (historical evidence, not reopened)

| Scenario | Decision | Key evidence |
|---|---|---|
| A host prompt cache 32 GiB | KEEP | 5/5 hits vs 0/5 at 8 GiB; peak RSS 32,365 MiB with 10 × 40K sessions |
| B helper beside Qwen3.8 | REJECT both routes | Title: 154 s vs 149 s (inside spread). Explore: **0 subagent calls**: explicitly delegated workloads were never exercised |
| C Ornith-122B experts in RAM | REJECT | 1.9× slower per step |
| D CPU embeddings | REJECT for current workload | hit@5 9/10 vs BM25 8/10; `tools/code-search.py` kept |
| E 256K KV in RAM | REJECT | tg 13.7 vs 32.1 t/s |

Contention data reusable for Profile J: the Qwen3.8 step slows **+9.6%** with the hybrid coder busy (`-ncmoe 48`, 32.9 t/s, 1.5–3.3 GiB VRAM, 17.2 GiB RSS) and **+5.3%** with a CPU-only 8B (12.7 t/s). Both exceed the proposed 5% primary-slowdown target, so Profile J must show throughput gains that outweigh it, or schedule secondary work off primary decode.

### Speculative decoding (new facts)

- b13070 contains `--model-draft`, `--spec-draft-*`, implementations `draft-mtp`, `draft-eagle3`, `draft-simple`, `ngram-cache`, `ngram-mod`, `ngram-simple`, `ngram-map-k`, and `--lookup-cache-static/dynamic`.
- **The Qwen3.8 GGUF already carries an MTP head** (`qwen35.nextn_predict_layers`, `blk.64.nextn.*`); llama-server logs "unused tensor … ignoring".
- Never tested. Vulkan + `qwen35` support per mode is UNVERIFIED.
- AI ticket 10 (Magnitude engine, open) is the only planned look at drafters; E9 must not duplicate it.

## 4. Existing reusable mechanisms

| Mechanism | Location | Reuse for |
|---|---|---|
| `scripts/q <label> -- <cmd>` (PASS/FAIL, ≤ 40 lines, full log in `.scratch/.logs/`) | roadmap | Profile G seed; E1 |
| `.opencode/opencode.jsonc` (72K effective window, compaction keep 8000 / buffer 35%, tool denies, read-only allows) | roadmap | E1 treatment (see C-3) |
| `.opencode/agents/{brief,fixer,review}`, commands `/brief /review /ledger`, skills `quiet-run`, `ticket-session` + `brief-template.md` | roadmap | Profile F seed (brief = proto Context Pack, 6,000-char cap); loop control (fixer stops after 3) |
| `~/AI/tools/token-ledger.py` (journald → `benchmarks/token-ledger.csv`: prompt_total, evaluated, reused, prefill_s, generated, decode_tps) | AI | Server-side token truth |
| `benchmarks/2026-12-09-model-compare/run-one.sh` + `score.py` (wall time, suite, mutation, tool calls, tokens) | AI | Run-harness seed for E0–E10 |
| `contention.py` (AFK step), `needle.py`, `cache-bench.py`, `smoke_check.py`, `llama-health.sh`; tests in `tools/tests/` (69 pass) | AI | Contention gates (I, J), cache experiments, E9 |
| GATE.md convention (verdict, criterion/evidence table, caveats, files) | AI | Experiment evidence format |
| Jarvis checks: `npm test` (61 files, contract rules), `check <id>`, `check:meta`, `check-meta-05…22`, `check-meta-21` (coherence, inventory, geometry fingerprints vs `baseline.json`, draw-call budget, anchors), `check-glsl-21`, `perf-21` (240 frames; `valid:false` on software GL), `baseline-21`, `layout/check-layout.mjs [--meta]`, layout `--verify vN` | roadmap prototype | Profile G checks (orchestrate, do not rewrite) |
| `src/fingerprint.ts` (`geometryFingerprint`, `materialFacts`, `displayLuminance`) | roadmap prototype | Geometry and material gates |
| Captures and contact sheets (never asserted) | roadmap prototype | Human visual-review packets |
| Discovery method, five triage gates, measurement protocol | `research.md` §4 | Methodology seed (its 15%-input-token keep rule is superseded by brief §13) |
| Lifecycle: `promote` (evidence `path:/config:/url:`, `invoke`, `--attest`), `retire`, `presence`, append-only `vault/log.md`, `export-state` → `roadmap/tool-discovery/tool-state.json` | Agentic OS | Upstream promotion endpoint |
| `sync-matrix` (reads roadmap HEAD via git, refuses dirty, sha256 per file, idempotent) | Agentic OS | The only path for new matrix rows into Agentic OS |

## 5. Discrepancies, obsolete assumptions and gaps

| ID | Type | Finding | Consequence |
|---|---|---|---|
| C-1 | GAP | `roadmap/.opencode/opencode.jsonc` cites `.scratch/token-optimisation/spec.md` tickets 02, 05, 07; AI profiles cite "token-optimisation ticket 03/04". **No such spec or tickets exist on any branch of either repo.** The config arrived in `e8acf93` from "the earlier attempt". | Those settings are unqualified treatments, not baseline. The new spec adopts or replaces them explicitly and fixes the dangling comments. |
| C-2 | CORRECTION | The brief's throughput figures are depth-0 bench numbers. | Use live, depth-bucketed rates (§3). |
| C-3 | CONFLICT | Two candidate controls: (a) the ticket-06/07 qualified configuration (global `opencode.jsonc`, 128K, no repo overrides); (b) the current repo config (72K, compaction 35%, denies, `OPENCODE_DISABLE_CLAUDE_CODE=1`), which agents run today but which was never qualified. | Owner decision D-03. |
| C-4 | RISK | `~/.config/opencode/opencode.json` (2026-12-11 21:27) sets `"permission": "allow"` beside `opencode.jsonc`, whose rules are `ask` plus a `git push*` deny. Precedence between the two global files is UNVERIFIED. | Possible silent loss of the push deny and edit prompts. Resolve before unattended runs (owner decision D-06). |
| C-5 | RISK | claude-mem is wired into OpenCode globally (plugin + MCP); observer is `CLAUDE_MEM_PROVIDER=claude`, model `haiku`. OpenCode session content therefore goes to Anthropic. `AGENTS.md` forbids anything from `~/AI/`, `~/.config/`, keys or `.env` reaching the cloud; sessions that read `~/AI/` (e.g. `/ledger`) breach it through the observer. | Data-flow decision D-05. |
| C-6 | RISK | `brief` and `review` agents use `opencode/deepseek-v4.1-flash-free` (OpenCode Zen, cloud). AI `SPEC.md:102` keeps cloud fallback out of scope for the workstation; roadmap AGENTS.md lets repo code go to the cloud. | Not a contradiction (different scopes), but every run declares its cloud routing, and cloud tokens count as auxiliary inference (brief §12.2). |
| C-7 | GAP | `roadmap/.opencode/commands/ledger.md` runs `~/AI/tools/token-ledger.py`: a hidden sibling-directory dependency. | Violates brief §3.3. Needs a versioned interface (allocation proposal, I-2). |
| C-8 | GAP | Matrix has **no rows** for RTK, tree-sitter, ts-morph, `opencode stats`, speculative decoding / MTP / draft models. | New rows go into `roadmap/tool-discovery/tool-matrix.csv` (the only source), then Agentic OS `sync-matrix`. The Agentic OS snapshot is pinned to roadmap `ae8859cc` (2026-12-02), before xerj was added. |
| C-9 | FACT | Overlap groups: `token-economy` = {context-mode, headroom, chisle, tokeneconomizer, ponytail}; `code-topology` = {codegraph, graphify, serena, codeflow, floorplan}. xerj (4C) and Repomix (4F) are in no group. | Comparative experiments follow these groups; xerj should join one (matrix edit). |
| C-10 | GAP | **No open Jarvis tickets** (01–20 and 32–40 resolved, 21–31 wontfix). | The benchmark suite is reconstructed from pinned pre-implementation commits plus known failing rows: check-meta-21's seven rows (incl. low tier 34 vs 32 draw calls), -07/-08 centre rows, -13, -15 hint fade, -14/-17/-18, AC-1 anchors after v5, unit test "legend count matches tools". |
| C-11 | FACT | In review (not approved at current version): `l0-far-starfield` v2, `l0-nebula-veils` v2, `l1-galaxy-fog` v2. All other assets approved. | Benchmark tasks never touch approval state; these three suit "material refinement" fixtures on throwaway worktrees only. |
| C-12 | GAP | Agentic OS `engine/schema/partners.json` is empty, so `promote`, `retire` and `presence` refuse everyone. `jarvis-34-38` is unmerged; health checks are not implemented; all 842 notes are `catalogued`; `vault/log.md` does not exist. | Upstream promotion (brief §14) is blocked until a partner is registered: an owner action, not a spec change. |
| C-13 | FACT | Agentic OS `evidence` is one `path:/config:/url:` string; schema strict and add-only; no commit-SHA, experiment or qualification field. | Workload qualification can be referenced through `evidence url:` plus the note body or free notes without a schema change. A `qualified_for` field would need an ADR (brief §14). |
| C-14 | GAP | No `.graphifyrc` or `.graphifyignore` in roadmap; graph = 11,649 nodes; queries return `.claude/skills` noise. `implement-11-20.md` says `.scratch/` is not indexed (stale). | E1 treatment item. |
| C-15 | RISK | roadmap `.mcp.json` launches Playwright MCP with `cmd /c` (Windows form) on a Linux host. | Likely inert; Profile G uses the prototype's own Playwright scripts, not MCP. |
| C-16 | FACT | `original-prototype.sha256` does not cover `jarvis-layout.prototype.html` and "moves with the data" (changed once for the 864-tool data). | Each benchmark task carries its own protected-file manifest. |
| C-17 | GAP | Per-message token fields in `opencode session export`, when the `tool_output` cap applies, and Code Mode reliability on Qwen3.8 are all UNVERIFIED (research.md §5). | Measurement-infrastructure ticket settles these before E1. |
| C-18 | FACT | roadmap and Agentic OS use `docs/adr/NNNN-kebab.md`; the AI repo has no ADR folder (decisions live in SPEC and GATE files). | ADRs go to the repo that owns the decision. |

## 6. Addendum (2026-12-12): repository-state reconciliation after the Phase 1 review

| ID | Type | Finding | Consequence |
|---|---|---|---|
| C-19 | CORRECTION | Agentic OS now has `origin = https://github.com/JozsefKiss90/agentic-os` (PUBLIC). GitHub holds **one branch, `jarvis-34-38` @ `6ef02ea`, which is the default branch**. Local `main` @ `533a25c` and the `ticket-*` / `jarvis-29-33` branches are local only. The integration worktree `~/Code/agentic-os-int` tracks `origin/jarvis-34-38` with no divergence. | Upstream-integration requirements pin AOS by commit on `jarvis-34-38`, not `main`. Whether `main` is retired or re-established is an AOS housekeeping decision, recorded as a promotion-phase dependency, not a programme decision. Supersedes the "no git remote" part of C-12. |
| C-20 | RISK | roadmap, AI and agentic-os are all **PUBLIC** on GitHub. | Anything committed is published. Committed evidence is limited to manifests, hashes, compact run records and GATE files (ADR 0006); raw sessions, logs, `~/.config` content and journald extracts never enter any of the three repos. `evidence: url:` links from the AOS vault resolve publicly. |
| C-21 | FACT | roadmap `jarvis-panel-11-20` = `origin/jarvis-panel-11-20` @ `26193e9` (this effort's Phase 0/1 documents, committed by the owner). AI `main` is 1 commit ahead of `origin/main`. | Pins for Phase 2/3: roadmap `26193e9`, AI `a6883a8`, AOS `6ef02ea`. |
| C-22 | FACT | Pinned llama-server b13070 `--help` lists `--spec-type none, draft-simple, draft-eagle3, draft-mtp, draft-dflash, draft-dspark, draft-dflash2, draft-lilicorr, ngram-simple, ngram-map-k, ngram-map-k4v, ngram-mod, ngram-cache`, the `--spec-draft-*` family and `--spec-ngram-*` sizes; `--lookup-cache-static/dynamic` are listed under "example-specific params". | MTP, n-gram and prompt-lookup modes are present in the binary. Whether `draft-mtp` uses the in-GGUF `nextn` head without `-md`, and whether speculative rollback works with `qwen35`'s 48 linear-attention (recurrent-state) layers on Vulkan, is UNVERIFIED and is the first E9 gate. |
