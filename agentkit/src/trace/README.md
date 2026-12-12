# trace

The requirement trace check (TOK-GOV-09).

Stage: incubation.

```
agentkit trace-check --defs <spec.md>... --trace <traceability.md> --prefix <P>... [--external <P>...] [--cite <file>...]
```

A requirement is defined by a table row whose first cell is exactly its ID (`TOK-SEC-01`, with `*` and backticks ignored). An ID is a prefix from `--prefix`, then letter-digit segments, then a number; it is not read inside a longer ID (`T-MET-1` holds no `MET-1`). Ranges (`MET-RUN-01…06`, `...`, `–`) are expanded with the first ID's digit width, and a family wildcard (`MET-NFR-*`) covers every defined ID in the family.

It reports every defined ID missing from the trace file, and every ID cited in the trace file or in a `--cite` file that no spec defines, with its file and line. A prefix given with `--external` is defined elsewhere and is not checked. Exit 0 when both lists are empty, 1 otherwise. Open questions (`DET-Q1`) and suite names are not requirements, by design. A cited range's two ends must be defined; IDs between them need not be, since families such as `OCO-10…60` are numbered with gaps.

The roadmap runs it as `npm run trace-check`, citing every ticket under `.scratch/token-optimisation/issues/`.
