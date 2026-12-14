# 01: Pin the approved sphere and compile the REZ packet

**Status:** resolved

**What to build:** Interpret both images, pin the approved sphere source, and prepare narrowly scoped JLCP1 tickets, packet and acceptance.

- [x] Inspect both local visual references and all five required baseline modules.
- [x] Supply a concrete visual target, preservation/transformation inventory, deterministic CPU acceptance and scope manifest.
- [x] Supply the sequential briefs and owner approval gate.
- [x] Run the approved sphere's own test file and frozen-original hash check.

## Comments

Reference source pinned to `d847dfbe7fc8da855f90d7389a805e3ed1293ce4`. Both images were opened directly; see [spec](../spec.md) for hashes, visual analysis and the decisions made from it. `scripts/q rez-sphere-baseline -- node --test .scratch/jarvis-network-panel-design/prototype/src/assets/l3-galaxy-centre/factory.test.ts` passed 8 tests; frozen-original checksum passed. Cloud preparation only; zero Qwen attempts and no asset implementation or captures.

`rez-prep-final` passed: compiler and evaluator syntax, REZ02 compiled task schema validation, independent acceptance rejects the missing target on the untouched baseline, frozen-original hashes and clean prototype diff. The REZ02 smoke prompt was about 3.4k tokens by bytes/4; logical input will be measured by JLCP1. Later candidate checks and owner visual review require Qwen's implementation; no performance or token savings have been measured.

Revision 2026-12-14 (cloud preparation, no Qwen attempts). Briefs 02–05 were restructured into seven explicit sections: reuse, authorised transformations, invariants, context, permitted files, checks, and timebox and stop. Tickets 02–05 now carry a matching card and operator procedure. Excerpt ranges were corrected: the sphere point shader now starts at `factory.ts:103` instead of 107, and stage 05 now receives `registry.ts:30–36` and `145–238`, which add the L3.4 import and the `AssetRecord` mapping. The scope manifest, independent `verify.mjs`, budgets and ticket count are unchanged. `rez-tickets-validate` passed: REZ02 compiles and validates, with about 4.5k prompt tokens by bytes/4. `rez-tickets-frozen` passed. The sequence awaits owner approval before any implementation.
