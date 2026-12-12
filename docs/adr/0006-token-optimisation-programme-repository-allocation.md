---
status: accepted
---

# The token-optimisation programme is specified in roadmap, measures inference in AI, incubates generic tools in agentkit, and only references Agentic OS

The token-efficient agentic execution programme (`.scratch/token-optimisation/`) spans three repositories. Each capability has one owner:

- **roadmap** owns the programme. That covers the master spec and five of the six subordinate specs, the Jarvis benchmark suite and adapters, experiment definitions and GATE files, isolated experimental OpenCode profiles, and new tool-matrix rows.
- **AI** (`JozsefKiss90/AI`) owns everything the model server decides. That covers serving profiles, resource admission, contention measurement, the server-side token ledger, and the speculative-decoding micro-benchmarks (E9a) with their own spec at `artifacts/inference-optimisation/SPEC.md`.
- **Generic mechanisms** incubate in one lint-isolated package directory, `roadmap/agentkit/`. These are the Context Pack compiler, the verification orchestrator, the structured-patch runner, the batch preparer, the run recorder and the experiment runner. They leave for their own repository only through the extraction gate below.
- **Agentic OS** gains no runtime, no status values and no schema change. A tool that qualifies is promoted with the existing `promote --evidence url:…` pointing at a GATE file. Workload-specific qualification is linked from a note body or a free note, never copied, and it never changes ecosystem-wide status.

Dependencies run one way: Agentic OS → roadmap (`sync-matrix`, evidence links) → AI (a versioned CLI contract and pinned profile values). AI depends on nothing in roadmap or Agentic OS. Every cross-repository run records each repository's commit, the agentkit version, the OpenCode version, the hash of the experimental config directory, the model sha256, the runtime build and the profile hash.

The allocation matrix, alternatives and owner decisions D-01, D-03, D-04 and D-05 are in `.scratch/token-optimisation/phase-1-repository-allocation.md`. The evidence base is in `phase-0-source-reconciliation.md`.

## Extraction gate for agentkit components

A component is extracted into its own repository only when **all** of the following hold. Qualification by a second, non-Jarvis consumer is necessary but not sufficient.

1. It has been qualified by a second consumer that is not Jarvis.
2. It has independent unit and integration tests that run without the roadmap checkout.
3. It has no Jarvis-specific imports or dependencies.
4. It has no hard-coded workstation paths (`~/AI`, `/home/...`) or sibling-repository paths.
5. Its public interfaces are documented and versioned.
6. Its configuration is portable: everything comes from the caller, with no environment assumptions.
7. Dependency boundaries are enforced by lint or tests, not by convention.
8. It has been shown to install and run on its own.
9. Extraction, migration and rollback procedures are written down and the rollback has been exercised.

The stages stay distinct: **incubation** (in agentkit, Jarvis is the only consumer) → **generic qualification** (passes its own tests and fixtures) → **cross-project qualification** (a second consumer's GATE) → **upstream promotion** (extraction ADR, matrix row, Agentic OS `promote` once its prerequisites exist).

## Evidence and security rules this decision fixes

- The three repositories are public. Commits carry only approved, non-sensitive manifests, sha256 hashes, compact run records and GATE files.
- Raw sessions, logs, captures and journald extracts stay local and gitignored. Screening evidence is kept for 90 days. Raw evidence behind a significant KEEP, the final integrated benchmark or a cross-project qualification goes to a long-term local archive.
- The primary measured programme is local-only. A security preflight has to show this before E0. Any cloud experiment authorised later is a separate cohort with declared data flows and is never pooled with local-only results.
- Experiments use isolated OpenCode configuration directories. Global OpenCode configuration is not changed by this programme. Global remediation is a separate, owner-approved operational task.

## Considered Options

- **A dedicated qualification repository from the start.** Rejected for now. It would create a repository before any mechanism has shown reuse, and every experiment from E0 on would have to pin three repositories. It remains the destination of the extraction gate.
- **Agentic OS hosts the methodology, harness and generic tools.** Rejected. Agentic OS is a governance register in which nothing acts ("every command is run by hand"; health checks and anything that acts are deferred in its spec). It would also attest the output of an executor living in the same repository. A read-only view of qualification results in Jarvis would need its own Agentic OS ADR.
- **The AI repo hosts the whole programme.** Rejected. Its scope is the workstation, and its content may not go to cloud models, which would rule out cloud review of generic code. It keeps the inference domain.
- **TS or FounderOS as host.** Rejected. TS is a learning workspace and may become a cross-project consumer. FounderOS is a business application.

## Consequences

- `roadmap/agentkit/` will exist as a package directory with its own tests and a lint rule that forbids imports from `.scratch/`, the Jarvis prototype and absolute home paths.
- The `/ledger` command's direct call of `~/AI/tools/token-ledger.py` becomes a configured, versioned CLI contract whose AI commit is recorded per run.
- New tools such as RTK, tree-sitter, ts-morph, `opencode stats`, speculative decoding and MTP, and in-house agentkit components enter only through `tool-discovery/tool-matrix.csv`, and reach Agentic OS only through `sync-matrix`.
- Agentic OS promotions are blocked until a partner is registered and its lifecycle prerequisites are met. These are dependencies of the promotion phase, not work in this programme.
- An extracted component leaves with its history (`git subtree split`). The extraction gets its own ADR.
