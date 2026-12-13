#!/bin/sh
# Q5: does a summary request whose response headers do not arrive time out at ~300 s and get re-sent?
# 20,000-token limit; summary attempt 1 withholds its headers for 330 s, attempt 2 answers at once. ~5.5 min.
cd "$(dirname "$0")"
python3 mkscript.py 6 '{"summary":[{"delay_headers":330},{}]}' > scripts/timeout-summary-headers.json
exec ./probe.sh timeout-summary-headers "${1:-18210}" scripts/timeout-summary-headers.json scripts/cfg-20k.json 480 "Read the files one at a time, then answer."
