#!/bin/sh
# MET-PRO-07: the sampling values the server applied, from llama-server's /slots (the params of each
# slot's last task). Run right after the agent exits, with nothing else using the service.
# Only the last request of the run is shown; the output's `limitation` says so, and the run record keeps it.
set -eu
curl -s -m 10 -H "Authorization: Bearer $(cat "$HOME/.config/llama/api-key")" http://127.0.0.1:8081/slots | python3 -c '
import json, sys
slots = json.load(sys.stdin)
keys = ["temperature", "top_k", "top_p", "min_p", "seed", "repeat_penalty", "presence_penalty", "frequency_penalty", "dry_multiplier", "xtc_probability", "typical_p", "top_n_sigma", "samplers", "reasoning_format", "chat_format", "n_predict"]
p = slots[0]["params"]
print(json.dumps({"values": {k: p.get(k) for k in keys}, "source": "llama-server /slots: params of slot %d last task (id_task %s), read after the run" % (slots[0]["id"], slots[0].get("id_task")), "limitation": "the last request of the run only; earlier requests are assumed to have used the same values"}))
'
