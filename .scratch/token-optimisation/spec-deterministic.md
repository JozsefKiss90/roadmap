# Spec: deterministic engineering: Profiles F, G and H

Status: draft for the readiness review (2026-12-12). Owner: roadmap (generic parts move with `agentkit/` on extraction). Prefix: **DET**. Parent: `spec.md`. Method: `spec-methodology.md`.

## 1. Purpose and scope

Each profile replaces model-driven work with deterministic computation:

| Profile | Replaces | Experiments |
|---|---|---|
| F, Context Compiler | Model exploration | E6, E6r |
| G, Execution and Visual Verification | Model inspection | E7 |
| H, Structured Patch Execution | Generated code | E7h |

For each profile the spec separates the generic mechanism (`agentkit/`) from the Jarvis adapter (`TO/jarvis/`).

## 2. Problem statement

Today the model:

- explores the repository by itself, through graphify queries and reads;
- runs checks one at a time and reads the logs to diagnose them;
- writes whole edits even for value changes the repository could make deterministically.

At ~29 t/s decode, every avoided generated token and every avoided exploration turn is directly visible in wall-clock time (C-2).

## 3. Existing implementation and measured baseline

| Existing mechanism | Path | Reused by |
|---|---|---|
| `brief` agent + `brief-template.md` (Goal, verbatim Acceptance, Files to touch with symbol and lines, read-only files, Commands, Rules that bite, Open questions; 6,000-char cap) | `.opencode/agents/brief.md`, `.opencode/skills/ticket-session/` | F (the pack's human-readable part) |
| graphify CLI (`query`, `path`, `explain`, `section`) | global | F (retrieval) |
| `scripts/q` quiet-run wrapper | `scripts/q` | G (single-check wrapper) |
| Jarvis checks: `npm run typecheck`, `npm test` (61 files), `check <id>`, `check:meta`, `check-meta-05…22`, `check-meta-21` sections, `check-glsl-21`, `perf-21`, `baseline-21`, `layout/check-layout.mjs [--meta]`, `layout/build.mjs --verify vN`, captures and contact sheets | `prototype/` | G (catalogue) |
| `src/fingerprint.ts` (geometry fingerprint, material facts, display luminance) | prototype | G and H validation |
| `defineAsset`, `BUILT` registry, `COMPOSITION`, `PALETTE_GROUPS`, `AssetFactory` contract | prototype | H operations |

No measurement exists yet of how much of the model's token use goes to exploration and verification. E0 provides it: M12, M16 and M18, split by tool type.

## 4. Source-of-truth references

Jarvis spec and AGENTS.md hard rules (measured facts, never pixels; colours only in `src/look/`; no React or DOM in factories; only the owner approves). Tool-matrix rows for ts-morph and tree-sitter come from OCO-02.

## 5. Architectural context

`spec.md` §5. Profiles F, G and H run on the CPU outside the model's context. Only their compact outputs enter a session.

---

## F. Deterministic Context Compiler

### F.6 Functional requirements

| ID | Requirement |
|---|---|
| DET-F-01 | **Input.** A ticket file (`issues/NN-*.md`) or a task definition (MET-TSK) plus an adapter config. The compiler parses Goal, Acceptance and the referenced spec sections, and extracts acceptance criteria verbatim with their IDs. |
| DET-F-02 | **Relevance.** It identifies relevant files and symbols from four sources: (a) paths and symbols named in the ticket; (b) `graphify query/path/explain` results under a token budget; (c) static import traversal (TypeScript module graph, depth-limited); (d) adapter rules, for example "asset tasks include `contract.ts`, `asset-meta.ts`, `registry.ts`, `look/index.ts`". |
| DET-F-03 | **Source ranges.** It extracts line ranges, not whole files: the symbol's definition plus N lines of context, and the type declarations of imported symbols. |
| DET-F-04 | **Boundaries.** It records the mutation boundary (allowed globs) and the protected files with their sha256, both taken from the adapter and the task. |
| DET-F-05 | **Commands.** It lists the exact test and check commands for the task, taken from the Profile G catalogue rather than invented. |
| DET-F-06 | **Baseline.** It attaches baseline measurements: the current check status, plus any relevant geometry fingerprint, draw calls and perf from `baseline-21` outputs, at the base commit. |
| DET-F-07 | **Provenance.** It records the repository commit, the hash of each included range, and the versions of the generator and the index. |
| DET-F-08 | **Budget.** It applies a per-pack token budget, measured with the model's tokenizer (`llama-tokenize`). Content is cut in priority order: acceptance → boundaries → commands → definitions → dependencies → baseline → background. What was cut is listed. |
| DET-F-09 | **Validation.** Each pack is checked for **completeness** (every acceptance criterion present; every named file either included or listed as excluded with a reason) and **freshness** (every included range's hash matches the clone at run time). A stale pack is rejected. |
| DET-F-10 | **Format.** The pack is `context-pack.json` (schema `agentkit/schema/context-pack.schema.json`, versioned) plus a rendered `pack.md` given to the model. The rendering is compatible with `brief-template.md` sections, so the existing `ticket-session` flow can use it. |
| DET-F-11 | **Contamination.** Packs are built inside the run clone at the base commit, and the MET-CON-06 scan runs on them. |
| DET-F-12 | **No heavy RAG.** No embedding service or vector store is used. Ticket 08 Scenario D (BM25 8/10 against embeddings 9/10) stands; adding embeddings needs a new hypothesis. |
| DET-F-13 | **Repomix variant (E6r).** For packs that need whole-module context, the compiler may embed a Repomix `--compress --include <files>` skeleton for the listed files, with the Repomix version pinned. |

### F.7–F.8 Non-functional requirements and non-goals

- Pack build ≤ 60 s on the CPU for an M task (PROPOSED).
- Deterministic: the same inputs give a byte-identical pack.
- Non-goals: semantic search services; a model-written summary inside the pack, which would be auxiliary inference and must be measured as such if it is ever proposed.

### F.9–F.12 Components, interfaces and ownership

| Part | Generic (`agentkit/context/`) | Jarvis adapter (`TO/jarvis/context.json`) |
|---|---|---|
| Ticket parser | Markdown section parser driven by a configurable heading map | Heading map for Jarvis tickets and briefs |
| Retrieval | graphify CLI client; TypeScript import walker | Always-include rules for asset tasks; excluded paths (`dist/`, `captures/`, `layout/versions/`) |
| Boundaries | Glob and hash engine | Protected-file set: the frozen original, `jarvis-layout.*.html`, approved asset states, `original-prototype.sha256` targets |
| Commands | Read from the G catalogue | — |
| Baseline | Generic JSON attachment | Paths to `baseline-21` outputs |

The CLI is `agentkit context build --task <task.json> --adapter <context.json> --out <dir>` and `agentkit context check --pack <dir> --repo <clone>`.

### F.13–F.14 Alternatives and decisions

- **Extend the `brief` agent** (a model writes the pack) **or a deterministic compiler.** Decision: deterministic compiler. The brief agent uses DeepSeek (cloud) and spends generated tokens. Its template is kept as the rendering format.
- **Graphify, xerj or CodeGraph as the retrieval backend.** The generic interface takes a pluggable retriever, and the default is graphify. If E4 or E4c produce a KEEP, the KEEP backend is used.

### F.15–F.17 Experiments

| ID | Exp. | Hypothesis | Control → treatment | Primary metrics | Gates |
|---|---|---|---|---|---|
| DET-F-30 | E6 | Starting the session from a validated Context Pack cuts exploration turns (M16), tool-output tokens (M12) and wall-clock (P3) with no loss of acceptance | SEL-4 (brief written by the operator as in E0) → SEL-4 + Context Pack | M16, M12, M08, M06, P3, M15 | G-H*, G-P1/P3 |
| DET-F-31 | E6r | Repomix-compressed skeletons in the pack help on cross-file tasks (H03, N03) more than ranges alone | SEL-4 + F → SEL-4 + F + Repomix | M06, M16, M19 | G-H*, G-P* |

Both are measured cold and warm, because the pack changes the prefix (MET-PRO-05).

---

## G. Deterministic Execution and Visual Verification

### G.6 Functional requirements

| ID | Requirement |
|---|---|
| DET-G-01 | **Catalogue.** A check catalogue declares, per check: id; command; working directory; preconditions (a build artefact exists); produced evidence paths; parser; result type (PASS/FAIL, UNCHANGED/CHANGED, number with budget); whether it needs a browser; whether it needs the GPU; whether it is deterministic or human-review; timeout; and which task metadata selects it. |
| DET-G-02 | **Selection.** Checks are selected from task or ticket metadata (asset ids touched, palette touched, layout touched, shader touched) and from the diff's changed paths, using adapter rules. The selection, with its reasons, goes into the report. |
| DET-G-03 | **Ordering.** Checks run in dependency order: typecheck → unit tests → asset build → per-asset check → GLSL compile → meta build → meta checks → layout build and verify → layout checks → perf → captures. A failure stops dependent checks and marks them `SKIPPED(dep)`. |
| DET-G-04 | **Concurrency.** Independent CPU checks run concurrently up to a worker limit (RES-I-12). Browser and GPU checks are serialised, and perf never runs alongside other browser work (DET-G-14). |
| DET-G-05 | **Raw evidence.** Complete stdout and stderr, JSON outputs and captures go to the evidence directory (reusing the `scripts/q` log layout). They are never placed in the model's context. |
| DET-G-06 | **Compact report.** The report contains only actionable evidence: one status per check, and for each failure the exact location (file:line, test name, asset id, state/view, metric and budget), ≤ 10 lines per failure, plus the path to the full log. An example shape is in the brief §7 Profile G. |
| DET-G-07 | **On-demand detail.** `agentkit verify show <check> [--lines a-b]` returns a slice of the raw evidence, so the model reads by range (as `quiet-run` does today). |
| DET-G-08 | **Human review is separate.** Captures and contact sheets produce `visual_review: PENDING` with a packet path. No automated check passes or fails visual acceptance, and no pixel comparison is added (AGENTS.md: measured facts, never pixels). |
| DET-G-09 | **Measured-fact semantics are preserved.** The orchestrator never reinterprets a check's verdict; it only parses and summarises it. |
| DET-G-10 | **Format.** The report is `check-report.json` (schema versioned) plus a rendered summary of ≤ 40 lines, the same budget as `scripts/q`. |
| DET-G-11 | **Geometry and material.** For touched assets it reports the geometry fingerprint as UNCHANGED or CHANGED against the base `baseline.json`, and material facts as a diff of named properties. A CHANGED result outside the task's declared targets is a G-H4 failure. |
| DET-G-12 | **Performance.** It reports `perf-21` results against the provisional baseline, with `valid:false` handled as `UNAVAILABLE (software renderer)` rather than as a pass. |
| DET-G-13 | **Exit semantics.** Exit 0 means every deterministic check passed; 1 means a deterministic failure; 2 means an infrastructure error (missing browser, crashed build). Human review never affects the exit code. |
| DET-G-14 | **Contention.** GPU perf measurement runs only when no other browser or GPU job is running. The orchestrator takes a lock in the run directory (no daemon). |

### G.7–G.8 Non-functional requirements and non-goals

- The orchestrator adds ≤ 5% overhead over running the same checks by hand.
- Its report is byte-stable for identical evidence.
- Non-goals: changing any prototype check script; new visual metrics.

### G.9–G.12 Components and ownership

| Part | Generic (`agentkit/verify/`) | Jarvis adapter (`TO/jarvis/checks.json`) |
|---|---|---|
| Runner, DAG, locks, timeouts | yes | — |
| Parsers | TAP (node --test), tsc, exit code, JSON verdict, `scripts/q` logs | Parsers for `check.mjs`, `check-meta-*`, `check-21` sections, `perf-21` JSON, `check-layout` |
| Selection rules | Path-glob and metadata engine | Rules mapping `src/assets/<id>/**` → `build:asset <id>`, `check <id>`, `check-meta-21 01-geometry`; `src/look/**` → GLSL, every meta check, palette groups; `layout/**` → `check-layout --meta` |

`scripts/q` stays the thin per-command wrapper, and the orchestrator calls it (or reproduces its log layout).

### G.15–G.17 Experiment

| ID | Exp. | Hypothesis | Control → treatment | Primary metrics | Gates |
|---|---|---|---|---|---|
| DET-G-30 | E7 | One orchestrated verification call with a compact report cuts verification turns, tool-output tokens and repair iterations, and raises first-pass correctness | SEL-4 (model runs checks through `scripts/q`) → SEL-4 + `agentkit verify` | M18, M12, M16, M15, P3 | G-H*, G-P1/P6 |

---

## H. Structured Patch Execution

### H.6 Functional requirements

| ID | Requirement |
|---|---|
| DET-H-01 | **Operation model.** A patch op is a JSON document `{op, target, params}` validated against a per-op schema. The model emits the op, and the runner applies it. |
| DET-H-02 | **Mutation boundary.** Each op declares the files it may touch. The runner refuses any write outside them and any write to a protected file. |
| DET-H-03 | **Validation.** Before an op is applied: schema, type and range checks (for example colour in gamut, emissive intensity within the spec range, a version that increments exactly). After: the selected Profile G checks. |
| DET-H-04 | **Idempotency.** Applying the same op twice gives the same result. A second application is reported as `NO_CHANGE`. |
| DET-H-05 | **Dry run.** `--dry-run` prints the unified diff and the checks that would run, and writes nothing. |
| DET-H-06 | **Rollback.** Each application is one commit in the run clone (or one stash-free patch file). `agentkit patch revert <id>` restores the previous state exactly. |
| DET-H-07 | **Diff and evidence.** The diff, the op JSON, the validation results and the selected check report are stored as evidence. The model receives only the status and diff stats. |
| DET-H-08 | **Mechanisms.** Transformations use the TypeScript compiler API or ts-morph for TS source, and structured JSON edits for JSON. tree-sitter is allowed for read-only extraction. Regex editing of source is forbidden. ts-morph and tree-sitter need matrix rows (OCO-02) and admission (TOK-SEC-05). |
| DET-H-09 | **When ordinary code generation is required.** Use ordinary model-generated code for: new behaviour (a new factory body, new shader logic, new animation); a change that spans more than the op's declared files; any op whose validation cannot express the acceptance criterion; and refactors without a catalogue op. The runner returns `UNSUPPORTED` with that reason rather than forcing an op. |
| DET-H-10 | **Format.** Op schemas live in `agentkit/schema/patch-ops/` (generic ops: `json.set`, `json.insert`, `ts.setObjectProperty`, `ts.addArrayElement`, `ts.renameSymbol`, `file.scaffold`). Jarvis ops are compositions of these defined in the adapter. |

### H.Jarvis operation catalogue (adapter: `TO/jarvis/patch-ops/`)

| Op | Built from | Validation | Boundary |
|---|---|---|---|
| `jarvis.material.set` (asset, material, property, value) | `ts.setObjectProperty` on the asset factory's material literal or the look entry | property in the allowed set; value type and range; colours only through `src/look/` names | `src/assets/<id>/factory.ts`, `src/look/**` |
| `jarvis.emissive.set` | as above | intensity range from the spec | same |
| `jarvis.palette.set` / `jarvis.palette.add` (key, light, dark, group) | `ts.setObjectProperty` / add in both themes + `PALETTE_GROUPS` | key present in **both** themes and in one group (AGENTS.md rule) | `src/look/palette.ts` |
| `jarvis.asset.bumpVersion` (asset, reason) | `ts.setObjectProperty` in `meta.ts` | version = `v(N+1)`; status set to `in review` (`APPROVAL_STATUSES`); `approvedVersion` never touched | `src/assets/<id>/meta.ts` |
| `jarvis.asset.register` (asset id, layer) | `ts.addArrayElement` on `BUILT` in `src/registry.ts` | id matches its folder; `meta.ts` exists; no duplicate | `src/registry.ts` |
| `jarvis.composition.add` (asset, placement rule) | `ts.addArrayElement` on `COMPOSITION` | placement references known layout maths; the stand-in replaced only if the asset is built | `src/meta/compose.ts` |
| `jarvis.geometry.setParam` (asset, documented param) | `ts.setObjectProperty` | only params documented in the asset's spec section | factory or look |
| `jarvis.asset.scaffold` (id, layer, states, views) | `file.scaffold` from templates in the adapter | contract skeleton compiles; the generated factory throws `NotImplemented` until the model writes its body | `src/assets/<id>/**` |
| `jarvis.layout.release` | Wraps the existing release process (`layout/build.mjs`, a new `versions/vN.html`, `--verify`) | never overwrites an existing version; `check-layout --meta` passes | `layout/**` |

Setting `approved` or `approvedVersion` is **not** an op. Only the owner sets approval.

### H.15–H.17 Experiment

| ID | Exp. | Hypothesis | Control → treatment | Primary metrics | Gates |
|---|---|---|---|---|---|
| DET-H-30 | E7h | On tasks expressible as ops (H01, H02, H09, N02, part of N03), ops cut generated tokens and repair iterations; on other tasks the `UNSUPPORTED` fallback costs ≤ 5% wall-clock | SEL-4 → SEL-4 + patch tools | M06, M18, M15, P3, M05 | G-H*, G-P2/P6 |
| DET-H-31 | E7h | (PROPOSED, ticket 19 review, 2026-12-13.) N02 is E7h's representative workload for constrained deterministic operations: a registry update, a metadata transformation and the verification that goes with them. E7h reports N02 apart from the other op-expressible tasks. Model-written code stays available for novel implementation through the `UNSUPPORTED` fallback | as DET-H-30 | as DET-H-30, and M04 | as DET-H-30 |

---

## 18. Acceptance criteria (implementation of F, G, H)

| ID | Criterion |
|---|---|
| DET-ACC-01 | Each generic component passes its own unit and integration tests with toy fixtures and no Jarvis data (TOK-UPS-02). |
| DET-ACC-02 | A boundary lint proves that `agentkit/` imports nothing from `.scratch/`, the prototype or home paths (TOK-ARC-01). |
| DET-ACC-03 | The F pack for every JQS task passes completeness and freshness. A planted stale range is rejected. |
| DET-ACC-04 | The G catalogue reproduces, on the base commit of every JQS task, the same verdicts as running the commands by hand. |
| DET-ACC-05 | Each H Jarvis op has a fixture test: apply, idempotent re-apply, dry run, revert, and a refused out-of-boundary write. |
| DET-ACC-06 | E6, E6r, E7 and E7h each have a GATE file with an outcome. |

## 19. Security

The orchestrator and patch runner run inside the run clone with the same isolation as the agent. They never read fixtures; the evaluator alone does.

## 20. Resources

F and G share the CPU budget in RES-I-12. Browser checks follow DET-G-14.

## 21. Failure modes

| Failure | Handling |
|---|---|
| Stale pack | Rebuild once, then fail the run's preparation step |
| Check infrastructure error (exit 2) | `infra_failure`, not a model failure |
| Op validation failure | Returned to the model as a compact error with the violated rule |
| Partial application | Impossible: write all or nothing, the same pattern as the Agentic OS engine |

## 22. Rollback

Removing the profile's tool entries restores the control. Each op application is revertible (DET-H-06).

## 23. Testing

DET-ACC-01, 04 and 05. Golden-file tests for the report and pack renderers.

## 24. Evidence

Packs, reports and op logs are raw evidence (TOK-EVD-01); their hashes go into the run record.

## 25. Upstream promotion

F, G and H are the first extraction candidates. Their X1 targets are, for G, the Agentic OS repo's own `typecheck` / `test` / `lint` catalogue, and for F, TS-repo lesson tasks (JQS-C). They follow the full ADR 0006 gate.

## 26. Open questions

| ID | Question |
|---|---|
| DET-Q1 | Should the pack be given as the first user message or as an instruction file? The prefix-cache effects differ, so measure both in E6 if feasible. |
| DET-Q2 | The ts-morph vs TypeScript-compiler-API choice (dependency weight vs ergonomics) is decided in the H implementation ticket. |
| DET-Q3 | Owner confirmation that `jarvis.layout.release` may be agent-invoked in benchmark clones (it never touches the real repository). |

## 27–28. Sequence and tickets

| Ticket (proposed) | Implements / qualifies | Depends on |
|---|---|---|
| T-DET-1 agentkit skeleton + boundary lint | TOK-ARC-01, DET-ACC-02 | ADR 0006 |
| T-DET-2 Profile G orchestrator (generic) | DET-G-01…14 | T-DET-1, T-MET-1 |
| T-DET-3 Jarvis check catalogue + parsers | DET-G adapter, DET-ACC-04 | T-DET-2 |
| T-DET-4 Profile F compiler (generic) | DET-F-01…13 | T-DET-1 |
| T-DET-5 Jarvis context adapter | DET-F adapter, DET-ACC-03 | T-DET-4, T-DET-3 |
| T-DET-6 Profile H runner (generic) | DET-H-01…10 | T-DET-1, OCO-02 rows |
| T-DET-7 Jarvis patch-op catalogue | DET-H Jarvis ops, DET-ACC-05 | T-DET-6 |
| T-DET-8 Qualify E7 | DET-G-30 | T-DET-3, SEL-4 |
| T-DET-9 Qualify E6, E6r | DET-F-30, 31 | T-DET-5, SEL-4 |
| T-DET-10 Qualify E7h | DET-H-30 | T-DET-7, SEL-4 |

## 29. Definition of done

DET-ACC-01…06 hold. Each profile has an outcome, and any KEEP has an extraction-readiness note against the ADR 0006 gate.
