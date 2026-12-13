# Spec: OpenCode optimisation (configuration, compression, retrieval, symbol tools, output and loop controls)

Status: draft for the readiness review (2026-12-12). Owner: roadmap. Prefix: **OCO**. Parent: `spec.md`. Method: `spec-methodology.md`.

## 1. Purpose and scope

This spec defines the experimental profiles and the agent-side experiments: E0, E1a–E1d, E1, E2, E3, E3h, E3r, E4, E4c, E5, E8, E8t, E8m, E8c and the cloud cohort CL. Its subject is the harness side of token efficiency, meaning how OpenCode is configured and which tools it carries. Model serving belongs to INF, and deterministic pre- and post-processing belongs to DET and RES.

## 2. Problem statement

The fixed prefix (skills, AGENTS.md, tool schemas), oversized tool outputs, unfocused retrieval, verbose generation and unbounded repair loops all consume the slow resources: decode and uncached prefill. Several third-party tools claim large savings, but those claims are vendor measurements made on cloud models (`research.md` §2).

## 3. Existing implementation and measured baseline

| Item | State | Source |
|---|---|---|
| OpenCode | v2.4.5 | Phase 0 §3 |
| Global config | `opencode.jsonc`: providers `local` (coder, 64K) and `local-qwen38` (131072 / 16384), permissions `ask` + push deny. `opencode.json`: claude-mem MCP + `"permission": "allow"`. Plugins `claude-mem.js`, `graphify.js` | C-4, C-5 |
| Repo config (`.opencode/opencode.jsonc`) | Qwen3.8 limit 73728 / 16384; compaction auto, keep 8000, buffer 35%; denies for claude-mem, image and video tools, websearch, worktree, session.move; read-only shell allows | C-1 (unqualified) |
| Recorded but unqualified claim | Starting prompt 13,401 → 5,874 tokens with `OPENCODE_DISABLE_CLAUDE_CODE=1` + denies | repo config comment |
| Agents | `brief` and `review` (DeepSeek cloud), `fixer` (stops after 3 failures) | Phase 0 §4 |
| Graphify | 11,649 nodes; no `.graphifyrc` or `.graphifyignore`; default budget ~2,000 tokens; noise from `.claude/skills` | C-14 |
| Matrix | overlap groups `token-economy` {context-mode, headroom, chisle, tokeneconomizer, ponytail} and `code-topology` {codegraph, graphify, serena, codeflow, floorplan}; xerj and Repomix ungrouped; no rows for RTK or `opencode stats` | C-8, C-9 |

## 4. Source-of-truth references

`research.md` §2–§3 for mechanisms and vendor claims, which remain claims. OpenCode v2 docs as cited there. Where a doc statement is marked UNVERIFIED, it is verified in the profile ticket (T-OCO-1).

## 5. Architectural context

Each arm is a complete, isolated OpenCode configuration directory. The runner (LC-2) launches OpenCode with `XDG_CONFIG_HOME`, `XDG_DATA_HOME` and `XDG_CACHE_HOME` pointed at run-local folders, plus whatever OpenCode-specific variables the profile ticket finds necessary. The arm therefore never reads `~/.config/opencode` (TOK-GOV-08, TOK-SEC-01).

## 6. Functional requirements

### 6.1 Profiles

| ID | Requirement |
|---|---|
| OCO-01 | `TO/profiles/E0/` reproduces the ticket-07 configuration, with **no cloud components**: the provider `local-qwen38` at 131072 / 16384, no claude-mem plugin or MCP, no graphify plugin unless the ticket-07 qualification had it (verify), and permissions `ask` replaced by an explicit allow-list for unattended runs plus denies for push, remote, network tools and `external_directory`. Every deviation from the literal ticket-07 setup is listed in `E0/DEVIATIONS.md` with its reason. |
| OCO-02 | Matrix edits come before trials: rows for RTK, `opencode stats`, tree-sitter, ts-morph and speculative decoding / MTP; xerj and Repomix assigned to overlap groups (proposed: xerj → `code-topology`; Repomix → a new `context-packing` group with Profile F). These go through `tool-discovery/` with its generator and tests. |
| OCO-03 | Each profile has a `manifest.json`: arm id, parent manifest, the mechanisms added or removed, pinned tool versions with checksums, install prefix, environment variables, the expected fixed-prefix size, and requirement IDs. The runner records the sha256 of the directory tree. |
| OCO-04 | Third-party tools are installed per arm under `TO/profiles/<arm>/prefix/`, with the version pinned and the checksum verified, after TOK-SEC-05 admission. They are never installed with `-g`, into the user's npm or cargo home, or into `~/.config`. |
| OCO-05 | The fixed prefix (M26) of every profile is measured in a fresh session before any task run, and recorded in the manifest. |
| OCO-06 | The profile ticket answers the open OpenCode questions and records each answer in the profile README: when `tool_output` caps apply (`research.md` §5 Q2); whether Code Mode (`execute`) works with Qwen3.8 (Q1); which file wins when `opencode.json` and `opencode.jsonc` coexist (C-4); and whether sampling can be pinned (MET-Q1). |

### 6.2 Experiments

All experiments use the method in MET. Each one lists its hypothesis, control → treatment, primary metrics, applicable gates and specific risks. The task set is JQS-S for screening and JQS-Q for qualification.

| ID | Exp. | Hypothesis | Control → treatment | Primary metrics | Gates | Specific risks and controls |
|---|---|---|---|---|---|---|
| OCO-10 | E0 | (baseline) Establishes the depth-bucketed prefill and decode rates, the fixed prefix, per-task acceptance and cost, and variance | — → CFG-E0 | all M, P | G-H* evaluated, no decision | 5 runs per task on JQS-Q; cold and warm |
| OCO-11 | E1a | The current repo config (72K window, compaction 35% / keep 8000, tool denies, disable-Claude-Code flag) lowers fixed-prefix and uncached input without hurting acceptance | CFG-E0 → E0 + repo config | M26, M08, M13, M19, P3 | G-H*, G-P1/P3 | The 72K cap may force compaction on L tasks; report the compaction count |
| OCO-12 | E1b | A tool-output cap (candidates 400 lines / 16 KiB and 200 / 8 KiB) cuts M12 and M08 without more re-reads | CFG-E0 → E0 + cap | M12, M08, M17, M01 | G-H*, G-P3 | The model may re-read in a loop; count repeated reads of the same path |
| OCO-13 | E1c | Advertising only the 2–5 needed skills and denying unused tool schemas cuts M26 by ≥ 50% | CFG-E0 → E0 + skill/tool pruning | M26, M08, M09 | G-H*, G-P3 | Prefix change: measure cold and warm |
| OCO-14 | E1d | A graphify `query_budget` of 800 plus a `.graphifyignore` (`.claude/`, `.agents/`, `node_modules`, captures) cuts retrieval tokens and noise | CFG-E0 → E0 + graphify hygiene | M12, M17, M16 | G-H*, G-P3 | The index is rebuilt in the clone (MET-CON-02) |
| OCO-15 | E1 | The combination of the E1a–d KEEPs is at least as good as the best single change | CFG-E0 → SEL-1 candidate | P3, M08, M06 | G-H*, G-P* | An interaction shows up here first |
| OCO-16 | E0-S | (Screening baseline; Revision 1, owner review 2026-12-13.) CFG-E0 on JQS-S before E0 runs on JQS-Q: it proves the corrected instrument, gives per-task acceptance, cost and variance on the screening tasks, and informs the trim of E0 (OCO-17) | — → CFG-E0 | all M, P | G-H* evaluated, no decision | At most 3 runs per task: 12 runs is the maximum planned scope. The first repetition runs, then the floor and safety rules apply (MET-PRO-14, MET-PRO-17). CFG-E0 unchanged. It does not start while an applicable hard gate is unavailable (MET-PRO-16) |
| OCO-17 | E0 | (Revision 1, owner review 2026-12-13.) E0's task set and repetitions are fixed after the E0-S review, or after a stopping rule has established a floor case. The untrimmed design of OCO-10 (20 tasks × 5 repetitions, 100 runs) is not run | — → CFG-E0 | — | — | The trim is the owner's decision (K-4), recorded before E0's first run |
| OCO-20 | E2 | Chisle's `execute.after` elision cuts M12 and wall-clock; its global AGENTS.md block costs less than it saves | SEL-1 → SEL-1 + Chisle (profile-local AGENTS block, measured separately) | M12, M26, M06, P3 | G-H*, G-P1/P3, G-H10 | The installer writes globally, so install it manually into the profile (OCO-04); terse-prose rules may affect tool calling; measure M17 failures |
| OCO-21 | E3 | context-mode's sandbox and FTS5 index cut M12 more than Chisle on log- and output-heavy tasks | SEL-1 → SEL-1 + context-mode | M12, M17, M26 | as E2 + licence (Elastic-2.0) recorded | The model must choose to search; nine tool schemas, so measure M26; never stacked with E2 |
| OCO-22 | E3h | Headroom as a proxy in front of `127.0.0.1:8081` cuts M08 while keeping the prefix byte-stable for the llama cache | SEL-1 → SEL-1 + Headroom proxy | M08, M09, P3 | G-H*, G-P3, G-H7 (proxy egress) | A cache miss costs more than it saves: report M09 per turn; the proxy runs inside the netns |
| OCO-23 | E3r | (Only if a hypothesis is written that RTK's command rewrites give a benefit that Chisle's filters do not.) | SEL-1 → SEL-1 + RTK | M12 | as E2 | Plugin compatibility with 2.4.5 is UNVERIFIED; DEFER if it does not load |
| OCO-24 | — | Compression selection: at most one of {E2, E3, E3h} enters SEL-2; a second only if a combined arm against the best single arm meets a gate | — | — | — | TOK-GOV-04 |
| OCO-30 | E4 | xerj (lexical mode, no proprietary Query-1 model: built from source) cuts generated tokens on exploration-heavy tasks | SEL-2 → SEL-2 + xerj MCP | M06, M16, M17, M19 | G-H*, G-P2, TOK-SEC-05/06 | Pre-1.0; `--insecure` forbidden; bind address must be 127.0.0.1; measure the resident context |
| OCO-31 | E4c | CodeGraph's single `codegraph_explore` call replaces grep-and-read chains | SEL-2 → SEL-2 + CodeGraph | M06, M17, M19 | as E4 | Telemetry off (`DO_NOT_TRACK=1`, verified in PF); vendor warns of +80% resident context |
| OCO-32 | — | Retrieval selection: graphify (already in SEL), xerj and CodeGraph compete; at most one new tool enters SEL-3 | — | — | — | TOK-GOV-04 |
| OCO-40 | E5 | Serena's LSP-backed symbol lookup and symbolic edits cut generated tokens and repair iterations on cross-file tasks | SEL-3 → SEL-3 + Serena MCP | M06, M18, M15 | G-H*, G-P2/P6 | Language-server start-up time counts toward M04; the large tool set sits behind Code Mode (OCO-06) |
| OCO-50 | E8 | Output and loop controls cut M06 and M18: a reasoning budget (if the template allows it), an explicit output-length instruction, a repair-iteration cap of 3 with the compact verifier report, and a "stop after PASS" rule | SEL-5 → SEL-5 + controls | M06, M07, M18, M15, P3 | G-H*, G-P2/P1 | Capping reasoning may cut acceptance: G-H1 decides |
| OCO-51 | E8t | TokenEconomizer's tool pruning and loop guard add value beyond E8 | SEL-5 → SEL-5 + TokenEconomizer | M17, M18, M06 | G-H*, G-P*; DEFER if it does not load on 2.4.5 | Its judge model must be local, or the arm moves to CL |
| OCO-52 | E8m | (a) Local: claude-mem's session-start index and tool schemas cost more fixed prefix than they save (expect REJECT for Jarvis tasks). (b) Value of memories: only in CL, or with a local observer after OPS-1 | (a) SEL-5 → SEL-5 + claude-mem read-only (observer off, pre-seeded memory DB of non-solution content) | M26, M08, P3 | G-H*, G-H7 | MET-CON-03 forbids memories that contain solutions: seed only with observations dated before the base commit |
| OCO-53 | E8c | Compaction by a local CPU model (Qwen3-8B CPU, measured at 12.7 t/s in ticket 08) shortens the primary model's wall-clock on L tasks that compact | SEL-5 → SEL-5 + `agents.compaction.model` = local CPU provider | M13, M04, M21 | G-H*, G-P1, G-C1 | Contention with the primary (+5.3% measured); applies only to tasks with ≥ 1 compaction |
| OCO-54 | E8r | (Revision 1, owner review 2026-12-13.) A reasoning budget cuts M07 and M06 without lowering acceptance | CFG-E0 → CFG-E0 + a reasoning budget set per request by the arm (values from a feasibility probe) | M07, M06, M04, M01, M28 | G-H*, G-P2/P1 | A separate mechanism from E8o. A feasibility probe on H01 comes first (MET-PRO-19); matched screening follows only if the mechanism is viable. A successful candidate value feeds E8 (OCO-50) and is not admitted to SEL-1 or SEL-2. Capping reasoning may cut acceptance: G-H1 decides. The production serving profile is not changed (TOK-GOV-08) |
| OCO-55 | E8o | (Revision 1, owner review 2026-12-13.) An output budget below 16,384 tokens per request removes cap-length reasoning runs without lowering acceptance | CFG-E0 → CFG-E0 + a lower `limit.output` (candidates 4,096 and 8,192) | M06, M07, M04, M01, M19 | G-H*, G-P2/P1 | As E8r: its own mechanism, a feasibility probe first, and a successful value feeds E8. A truncated tool call is a failed call: report M17 by class |
| OCO-56 | E8b.1–E8b.4 | (Compaction policy; Revision 1, owner review 2026-12-13.) Background summaries that are never applied cost decode time for nothing, and an applied summary is followed by repeated exploration. E8b.1: background compaction disabled. E8b.2: synchronous, just-in-time compaction. E8b.3: bounded reasoning and output for the summary request. E8b.4: deterministic task-state preservation across a compaction | CFG-E0 → CFG-E0 + one compaction-policy setting per arm | M13 (requested, completed, applied, never applied), M28, M29, M06, M04, M01 | G-H*, G-P2/P1 | Each arm exists only if ticket 49 verifies that OpenCode 2.4.5 supports it; current-version documentation is not proof. E8b.1 is the first feasibility probe (on H08, MET-PRO-19); a later arm is added only where evidence justifies it. Reported apart: summaries requested, completed, applied and never applied; staleness at application; context retained and discarded; repeated exploration after a compaction; queueing and retries. A successful value feeds E8 (OCO-50). E1a keeps the trigger threshold and the kept tail (OCO-11). The fifth candidate of the owner's review, delegation of the summary to another local model, is E8c's mechanism (OCO-53): its feasibility probe is recorded as E8b.5, and its qualification stays E8c, conditional |
| OCO-57 | CFG-MVE | (Capability-floor recovery; Revision 1, owner review 2026-12-13.) If E0-S establishes a severe productivity floor, a bounded feasibility workstream looks for a minimum viable execution configuration: separately identified mechanisms against excessive reasoning, excessive output, background compaction, unbounded exploration, dynamic context accumulation, contradictory agent instructions, and missing deterministic context preparation | CFG-E0 → CFG-MVE candidates, one mechanism identified at a time | M01, M04, M06, M28 | G-H* evaluated, no decision | CFG-MVE never replaces CFG-E0 and is not an adoption. It shows operational feasibility, not a qualified improvement (MET-PRO-19). CFG-E0's results are kept, and every later qualification uses a matched control. Broader E0 qualification does not start automatically after a severe floor |
| OCO-60 | CL | (Cloud cohort, only with owner authorisation) DeepSeek brief/review, DeepSeek compaction, and the claude-mem cloud observer, measured against their local equivalents | own CFG-CL0 | as above + data-flow record | G-H* + TOK-SEC-04 | Never pooled with local results |

## 7. Non-functional requirements

| ID | Requirement |
|---|---|
| OCO-NFR-01 | Profiles are self-contained: deleting the directory deletes the arm. |
| OCO-NFR-02 | No profile requires network access beyond loopback at run time (installs happen before PF, offline afterwards). |

## 8. Non-goals

- Changing the global configuration.
- Using cloud models in the local cohort.
- Adopting more than one tool per overlap slot without head-to-head evidence.
- Evaluating harnesses other than OpenCode (Goose, Crush and others stay unresearched, as `research.md` §3 notes).

## 9–10. Components and interfaces

The profile directories (LC-3) and `manifest.json` (OCO-03, schema in `agentkit/schema/manifest.schema.json`).

## 11–12. Ownership and dependencies

roadmap. Depends on MET (runner, collectors), on INF-10 (ledger), on matrix rows (OCO-02), and on PF.

## 13–14. Alternatives and decisions

- **Global vs per-arm installs.** Decision: per arm (TOK-SEC-05). Chisle and RTK installers write globally by default, so they are installed manually from a pinned release.
- **Stacking compressors.** Decision: one at a time (TOK-GOV-04), following `research.md`'s rule.
- **Keep or drop the repo config.** It is measured as E1a rather than assumed (D-03).

## 15–17. Hypotheses, arms and measurement

See §6.2.

## 18. Acceptance criteria (for this spec's work)

| ID | Criterion |
|---|---|
| OCO-ACC-01 | The E0 profile passes PF and reproduces ticket-07 behaviour on the ticket-06 task (fix quality and test result within ticket 07's recorded range). |
| OCO-ACC-02 | Every experiment in §6.2 has a GATE file with an outcome. E3r and E8t may be DEFER with the reason recorded. |
| OCO-ACC-03 | Every KEEP is adopted into `R:.opencode/` or `AGENTS.md` by its own ticket with a revert path, and the dangling C-1 comments are corrected. |

## 19. Security

TOK-SEC-01…07. For each tool the admission record lists its telemetry (CodeGraph on by default; claude-mem `telemetry.json` exists), its network calls, and whether it writes outside its prefix (detected by a filesystem diff of `$HOME` before and after the install).

## 20. Resources

Language servers (Serena) and indexers (xerj, CodeGraph) run with CPU and RAM recorded. They count toward the AI RAM budget; an index process may not push free RAM below 25 GiB.

## 21–22. Failures and rollback

A tool that crashes or hangs OpenCode gives the run the status `infra_failure`; three such runs in one arm give DEFER on G-H10. Rollback is deleting the profile; a repo adoption is reverted with a single `git revert`.

## 23–24. Testing and evidence

Each profile has a smoke test (fresh session, one read-only command, fixed-prefix measurement). Evidence follows TOK-EVD.

## 25. Upstream promotion

A KEEP tool is a candidate for Agentic OS `promote` (TOK-UPS-06) with evidence pointing at its GATE. An adopted configuration pattern (for example caps or pruning) is written up as a reusable profile template in `agentkit/profiles/`.

## 26. Open questions

| ID | Question |
|---|---|
| OCO-Q1 | Should ticket-07's graphify plugin and global commands be part of E0? This depends on what ticket 07 actually ran with (to be verified from `AI:benchmarks/2026-12-09-model-compare/`). |
| OCO-Q2 | The E1b cap candidates: are 400 / 16 KiB and 200 / 8 KiB the right pair? |
| OCO-Q3 | The xerj overlap-group assignment (`code-topology`) and a new `context-packing` group for Repomix: the owner confirms them as matrix edits. |

## 27–28. Sequence and tickets

| Ticket (proposed) | Implements / qualifies | Depends on |
|---|---|---|
| T-OCO-1 Profile mechanism and E0 profile; answer OCO-06 questions | OCO-01, 03–06 | T-MET-3, PF |
| T-OCO-2 Matrix rows and overlap groups | OCO-02, TOK-UPS-05 | — |
| T-OCO-3 Run E0 | OCO-10 | T-OCO-1, JQS suite |
| T-OCO-4 Run E1a–d, E1 | OCO-11…15 | T-OCO-3 |
| T-OCO-5 Admission and E2 / E3 / E3h (E3r conditional) | OCO-20…24 | T-OCO-4 |
| T-OCO-6 Admission and E4 / E4c | OCO-30…32 | T-OCO-5 |
| T-OCO-7 Admission and E5 | OCO-40 | T-OCO-6 |
| T-OCO-8 E8, E8t, E8m, E8c | OCO-50…53 | SEL-5 |
| T-OCO-9 Adopt KEEPs into the repo config; fix C-1 comments | OCO-ACC-03 | each KEEP |
| T-OCO-10 CL cohort (only if authorised) | OCO-60 | owner decision |

## 29. Definition of done

OCO-ACC-01…03 hold, and SEL-1 to SEL-4 and SEL-6's agent-side contributions are frozen as manifests.
