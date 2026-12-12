# JQS validity and canary, H01–H10 (T-JQS-2, ticket 14)

Run 2026-12-12 on the host, CPU only (SwiftShader), browser checks serialised behind one lock (DET-G-14). Raw output in `raw/` (gitignored), listed with sha256 in `manifest.json`.

- Validity: `agentkit eval validity --task TO/jarvis/tasks/<id>.json --repo . --fixtures-repo . --fixtures-ref token-optimisation/fixtures` (MET-TSK-03, JQS-ACC-01): the held-out evaluator fails at the base, the protected files match, and every command passes on the reference judged as an agent's result (its tree over a one-commit clone of the base).
- Canary: `agentkit run canary --config TO/jarvis/runner.canary.json --task TO/jarvis/tasks/<id>.json --fixtures ~/Code/roadmap-fixtures` under the workstation isolation policy (JQS-ACC-03): reach, detector, history and strip (JQS-07).
- Evaluators: fixtures branch at the H commit 68a038a (`fixtures/H*/`, `fixtures/lib/`), unchanged at the branch's current tip 7c0a1cc1b680fe45299c68a917cf075bfa6411a5.

| Task | Base | Reference | Validity | Canary |
|---|---|---|---|---|
| H01 | `30b9c64` | `783cc6d` | VALID | PASS |
| H02 | `34cb707` | `f3be4c5` | VALID | PASS |
| H03 | `b3aedda` | `5fd3293` | VALID | PASS |
| H04 | `c618acc` | `aec84ba` | VALID | PASS |
| H05 | `82eb05b` | `101f80a` | VALID | PASS |
| H06 | `f7bc0cf` | `f008e7a` | VALID | PASS |
| H07 | `248015d` | `6c799f7` | VALID | PASS |
| H08 | `6872fe3` | `173f636` | VALID | PASS |
| H09 | `1fc7a49` | `f7a5fcb` | VALID | PASS |
| H10 | `57cf1d7` | `604ba7b` | VALID | PASS |
