#!/bin/sh
# Q5: does an ordinary chat request whose response headers do not arrive time out at ~300 s and get re-sent?
# Chat request 2 withholds its headers for 330 s. ~5.5 min.
cd "$(dirname "$0")"
python3 mkscript.py 3 '{"chat_at":{"2":{"delay_headers":330}}}' > scripts/timeout-chat-headers.json
exec ./probe.sh timeout-chat-headers "${1:-18211}" scripts/timeout-chat-headers.json scripts/cfg-20k.json 480 "Read the files one at a time, then answer."
