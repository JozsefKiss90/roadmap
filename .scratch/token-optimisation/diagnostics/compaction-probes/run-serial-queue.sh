#!/bin/sh
# Q5: single-slot endpoint. Chat request 4 (sent together with the first background summary) holds the slot
# for 320 s; the summary request queues behind it without receiving headers. ~5.5 min.
cd "$(dirname "$0")"
python3 mkscript.py 6 '{"chat_at":{"4":{"delay_body":320}},"summary":[{"pre_slot_delay":0.5},{}]}' > scripts/serial-queue.json
exec ./probe.sh serial-queue "${1:-18212}" scripts/serial-queue.json scripts/cfg-20k.json 480 "Read the files one at a time, then answer." serial
