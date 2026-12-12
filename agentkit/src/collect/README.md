# collect

Collectors that read model, runtime and harness stores after a run (TOK-NFR-04).

Stage: incubation. So far only the token-ledger reader (T-TOK-LEDGER).

- `ledger.ts`: resolves the ledger command from `TOKEN_LEDGER` or a config file's `ledger.command`, runs it with `--json`, checks every row against the format-1 contract (INF-10) and records the commit of the repository the ledger lives in (INF-11). An unknown major `ledger_format` fails closed. `agentkit ledger path|read` (see `agentkit/README.md`).

The contract test (`test/collect/ledger.test.ts`) uses `test/collect/fixtures/ledger-v1.jsonl`, written from the INF-10 field list because the inference repository's `--json` output does not exist yet (its ticket 11). Replace it with a recorded output once that ships.
