# evidence

Evidence manifests, archive, retention and the commit scan (T-TOK-EVD; MET-RUN-05, TOK-EVD).

Stage: incubation.

```
agentkit evidence manifest <run-dir>
agentkit evidence verify <dir> [--manifest <manifest.json>] [--log <integrity.log>]
agentkit evidence archive <run-dir> --to <archive-root> --class screening|qualification|integrated|cross-project
agentkit evidence retain <runs-dir> --outcomes <outcomes.json> --log <RETENTION.md> [--days <n>] [--now <date>] [--apply]
agentkit evidence scan --config <evidence.json> (--staged [--repo <dir>] | <file>...)
```

- `verify` recomputes every listed file's size and sha256 and lists the files `changed`, `missing` or `unlisted`. Exit 1 on any mismatch. With `--log` it appends one `time dir OK|MISMATCH` line.
- `archive` verifies the run first, then copies its manifest, `run.json` and the listed files to `<root>/<class>/<run>`, sets folders to 0700 and files to 0400, verifies the copy and prints its manifest's sha256. The root must be mode 0700; an existing target is never overwritten.
- `retain` deletes only screening runs' `raw/` folders older than `--days` whose outcome is known, and appends a row to the retention log. Without `--apply` it only lists. Outcomes come from a file, because a results file has no date.
- `scan` checks files about to be committed under the consumer's scope: a file there that the allow list does not name, a secret, an absolute home path, and session text (a SQLite database, a `"role":` message marker, or a long prompt, text, content or reasoning string). One finding per rule per file; exit 1 on any. The roadmap runs it as `npm run evidence:scan` (staged files).

The archive root, its classes, the backup target and the restore drill are the consumer's policy, not agentkit's.
