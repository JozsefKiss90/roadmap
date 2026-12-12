---
description: Record local-model token use for this session in the ledger (usage /ledger <label> <since, e.g. "30 min ago">)
---

Token ledger rows just recorded:

!`L=$(node --experimental-strip-types --disable-warning=ExperimentalWarning agentkit/src/cli.ts ledger path --config "${TOKEN_LEDGER_CONFIG:-TO/config.json}") && "$L" --since "$2" --label "$1" | tail -12 && "$L" --summary --label "$1" && echo "ledger repository commit: $(git -C "$(dirname "$(realpath "$L")")" rev-parse HEAD)"`

Copy the summary line and the ledger repository commit into the current ticket's `## Comments`, under a "Token use" heading. Do nothing else.
