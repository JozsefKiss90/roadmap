# 02: agentkit skeleton and boundary lint

Ticket: T-DET-1
Type: implementation
Status: done
Blocked by: none
Wave: W1 (complete)
Owning repo: roadmap
Spec: spec-deterministic.md §27–28; spec.md §6–7; ADR 0006
Requirements: TOK-ARC-01, TOK-ARC-04, TOK-NFR-02, TOK-NFR-05, DET-ACC-02, MET-NFR-03
Authorisation: authorised by the owner (`/implement` of tickets 01–02, 2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

## Objective

Create `roadmap/agentkit/` as the incubation home for generic mechanisms, with a boundary lint that fails on any import of `.scratch/`, the Jarvis prototype or absolute home paths.

## Deliverables

- `agentkit/` package (TypeScript on the repo's pinned Node; no new runtime) with `README.md`, `schema/`, `src/<component>/` layout for collect, run, preflight, context, verify, patch, batch, trace.
- `agentkit lint-boundary` command and a unit test that plants a forbidden import and expects failure.
- A term check that fails on Jarvis or workstation constants in `agentkit/` (TOK-NFR-05, MET-NFR-03).
- Test entry point that runs offline and without the Jarvis tree (TOK-NFR-02).

## Dependencies and blocking conditions

- No ticket dependency.
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `agentkit/**` (new)
- `package.json` scripts entry for agentkit tests only
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Any component logic beyond the skeleton.
- A daemon, scheduler or service (TOK-ARC-04).
- New npm dependencies without admission.

## Acceptance tests

- `agentkit lint-boundary` passes on the skeleton and fails on a planted `.scratch/` import, a prototype import and a `/home/` path.
- The term check fails on a planted `jarvis` constant.
- The test suite passes with networking disabled (`unshare -n` or equivalent) and with `.scratch/` absent from a temporary copy.

## Benchmark requirements

None. No model session and no GPU measurement; correctness is shown by the acceptance tests.

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

Test output in the commit message summary; no run evidence.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- Skeleton, lint and term check committed with passing tests.
- README states the incubation stage (TOK-UPS-01).

## Upstream reuse implications

Generic agentkit component in incubation (TOK-UPS-01). It moves upstream only after generic qualification, cross-project qualification (X1) and all nine ADR 0006 extraction-gate conditions (TOK-UPS-04).

## Comments

**2026-12-12, built by an agent.** One commit on branch `jarvis-panel-11-20`, not pushed. No dependency added, no package installed, no network used.

Where things are:

- `agentkit/README.md`: the incubation stage (TOK-UPS-01), a stage table per component, the rules, and how to test and type-check.
- `agentkit/package.json`: private, `"type": "module"`, no dependencies. `agentkit/tsconfig.json`: strict and `erasableSyntaxOnly`, because Node runs the `.ts` files by stripping types (Node 22.23, no build step).
- `agentkit/schema/` and `agentkit/src/{collect,run,preflight,context,verify,patch,batch,trace}/`: one README each, otherwise empty.
- `agentkit/src/boundary/lint.ts`: `lintBoundary(packageDir, options)`, with three rules: `import` (a relative import that resolves into a forbidden path, naming the most specific one), `home` (an absolute home path or the tilde-slash prefix in any file) and `term` (a forbidden word in any file, in any case).
- `agentkit/src/cli.ts`: `agentkit lint-boundary <dir> [--root] [--forbid-path]… [--forbid-term]…`; exit 0 clean, 1 violations, 2 called wrongly.
- `agentkit/test/`: `node:test` tests at two seams, `lintBoundary` (5) and the command (3).
- Root `package.json`: one script, `agentkit:test`, which runs the lint and then the tests.

What the boxes do not say, and how I read them:

- **The forbidden paths and words live outside agentkit.** Writing `.scratch/…/prototype` or the consumer's name inside agentkit would itself break TOK-NFR-05. So the lint takes them as arguments, and the root script passes `.scratch`, the prototype path, and the terms `jarvis`, `r9700`, `gfx1201` and `qwen38` (the consumer, the GPU, its ISA and the local model profile). The tests spell their planted values in pieces, so they pass the check they test.
- **The prototype import is caught twice**, as an `import` of the prototype path and as the term. It lives under `.scratch/`, so `.scratch` alone would catch it; the separate path makes the message name it.
- **Type check.** agentkit has no dependencies, so `tsc` and `@types/node` come from `framework-map/node_modules`, with the command given in the README. It is not part of `agentkit:test`.

Acceptance tests (2026-12-12):

- `npm run agentkit:test`: `boundary: no violations`, then 8 passed, 0 failed.
- In a copy of the real tree, `npm run agentkit:test` exits 1 on each plant: an import of `.scratch/token-optimisation/x.ts` (`import .scratch`), an import of the prototype (`import .scratch/jarvis-network-panel-design/prototype` and `term jarvis`), a `/home/<user>` path (`home`) and a `'Jarvis'` constant (`term jarvis`).
- In a temporary copy holding only `agentkit/` and `package.json` (no `.scratch/`), `unshare -rn npm run agentkit:test` passes: no violations, 8 of 8 tests.
- The type check passes.

**2026-12-12, review fixes.** A two-axis review (standards, spec) found that the lint did not yet prove DET-ACC-02: six import forms passed it. Fixed, each with a test that failed first:

- A specifier split over lines, or in a template literal, is now read.
- A `file:` URL or an absolute specifier is now resolved like a relative one.
- A symbolic link leading into a forbidden path is reported (`link`), and every import target is resolved through links.
- A home path written as a `file:///home/…` URL is a `home` violation.
- A test pins the root script's `--forbid-path .scratch`, the prototype path and the consumer term, so a change to those flags fails the tests.

Still not covered, and written in the README: `#` subpath imports and tsconfig `paths` aliases (agentkit defines neither), and a template-literal specifier built from a variable. An import inside a comment counts as one. The term list does not hold loopback ports such as `127.0.0.1:8081`, since ports are too generic to forbid by word. `npm run agentkit:test`: no violations, 11 of 11 tests; the type check passes.
