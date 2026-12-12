# agentkit

Generic mechanisms for agent workflows: the experiment runner and run recorder, collectors, preflight, the Context Pack compiler, the verification orchestrator, the structured-patch runner, the batch preparer and the requirement trace check.

**Stage: incubation** (TOK-UPS-01, ADR 0006). One consumer uses agentkit today. A component moves on only through the recorded stages: incubation → generic qualification (its own tests and fixtures pass with no consumer data) → cross-project qualification (a second consumer's GATE) → upstream promotion (all nine conditions of the ADR 0006 extraction gate, and an extraction ADR).

| Component | Directory | Stage |
|---|---|---|
| collect | `src/collect/` | incubation (empty) |
| run | `src/run/` | incubation (isolation only; runner to come) |
| preflight | `src/preflight/` | incubation (empty) |
| context | `src/context/` | incubation (empty) |
| verify | `src/verify/` | incubation (empty) |
| patch | `src/patch/` | incubation (empty) |
| batch | `src/batch/` | incubation (empty) |
| trace | `src/trace/` | incubation (empty) |
| boundary lint | `src/boundary/` | incubation |
| schema validator and add-only check | `src/schema/` | incubation |

`schema/` holds the versioned interface schemas (TOK-ARC-02): run record, task, experiment, manifest and results. `schema/README.md` describes them, the `validate` and `schema-check` commands, and the add-only evolution rule.

## Rules

- **TypeScript on the repository's Node, nothing else.** Node runs the `.ts` files directly by stripping types, so the code uses only erasable syntax (no enums, no namespaces, no parameter properties). There is no build step and no runtime dependency. A new dependency needs a TOK-SEC-05 admission and the owner's approval first.
- **No standing process.** No daemon, scheduler or service (TOK-ARC-04). Every command runs and exits.
- **The boundary.** Nothing here imports the repository's working notes or any consumer's code, names an absolute home path, or holds a consumer- or workstation-specific constant (TOK-ARC-01, TOK-NFR-05). Consumer knowledge comes in as data, at run time.

## The boundary lint

```
node agentkit/src/cli.ts lint-boundary <package-dir> [--root <dir>] [--forbid-path <path>]... [--forbid-term <word>]...
```

It checks every file in the package:

- **import**: an import, re-export, `import()` or `require()` whose specifier (relative, absolute or a `file:` URL, in any quotes, across line breaks) resolves into a forbidden path, which is relative to `--root` (default: the package's parent). Symbolic links are followed. The most specific forbidden path is named.
- **link**: a symbolic link in the package that leads into a forbidden path. Links are never descended into.
- **home**: an absolute home path on Linux, macOS or Windows, as a path or a `file:` URL, or the tilde-slash prefix, anywhere in any file.
- **term**: a forbidden word anywhere in any file, in any case.

Not covered: `#` subpath imports and tsconfig `paths` aliases (agentkit defines neither), and a template-literal specifier built from a variable. An import inside a comment counts as an import.

Exit status: 0 no violations, 1 violations (one line each, `file:line rule target: text`), 2 called wrongly.

The forbidden paths and words are the consumer's, so they are not written here: the repository's `package.json` passes them in.

## Tests

From the repository root:

```
npm run agentkit:test
```

This runs the boundary lint on `agentkit/` with the repository's forbidden paths and words, then the unit tests (`node --test`). Both need no network and nothing outside `agentkit/` and the root `package.json`.

The type check uses a TypeScript compiler and Node types from outside the package, since agentkit has no dependencies of its own:

```
framework-map/node_modules/.bin/tsc -p agentkit --typeRoots framework-map/node_modules/@types
```
