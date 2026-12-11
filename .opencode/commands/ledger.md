---
description: Record local-model token use for this session in the ledger (usage /ledger <label> <since, e.g. "30 min ago">)
---

Token ledger rows just recorded:

!`~/AI/tools/token-ledger.py --since "$2" --label "$1" | tail -12 && ~/AI/tools/token-ledger.py --summary --label "$1"`

Copy the summary line into the current ticket's `## Comments`, under a "Token use" heading. Do nothing else.
