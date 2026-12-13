#!/bin/sh
# Table of the short probes. Usage: probes.sh <name> [port]   (each run-<name>.sh calls this)
# Every probe: private HOME under runs/<name>/home, stub2.py on loopback, no model, no GPU.
set -eu
cd "$(dirname "$0")"
name=$1; port=${2:-18230}
P="Read the files one at a time, then answer."
mk() { python3 mkscript.py "$@" > "scripts/$name.json"; }
cfg() { printf '%s\n' "$1" > "scripts/cfg-$name.json"; }
go() { export PROBE_STATE0 LOGFLAGS LOGLEVEL 2>/dev/null || true; ./probe.sh "$name" "$port" "scripts/$name.json" "scripts/cfg-$name.json" "${TMO:-120}" "$P" "${SERIAL:-}" "${P2:-}"; }
L20='"_model_limit":{"context":20000,"output":4096}'
case "$name" in
  a20k)        mk 12; cfg "{$L20}"; go ;;
  a40k)        mk 16; cfg '{"_model_limit":{"context":40000,"output":4096}}'; go ;;
  a20k-out16k) mk 12; cfg '{"_model_limit":{"context":20000,"output":16384}}'; go ;;
  real131k)    # CFG-E0 limits unchanged (131072 / 16384); the stub REPORTS inflated usage so the thresholds are reached
    mk 16 '{"chat_at":{"2":{"usage":{"prompt_tokens":20000,"completion_tokens":27}},"3":{"usage":{"prompt_tokens":40000,"completion_tokens":27}},"4":{"usage":{"prompt_tokens":50000,"completion_tokens":27}},"5":{"usage":{"prompt_tokens":54000,"completion_tokens":27}},"6":{"usage":{"prompt_tokens":56000,"completion_tokens":27}},"7":{"usage":{"prompt_tokens":58000,"completion_tokens":27}},"8":{"usage":{"prompt_tokens":70000,"completion_tokens":27}},"9":{"usage":{"prompt_tokens":90000,"completion_tokens":27}},"10":{"usage":{"prompt_tokens":105000,"completion_tokens":27}},"11":{"usage":{"prompt_tokens":108000,"completion_tokens":27}},"12":{"usage":{"prompt_tokens":110000,"completion_tokens":27}}}}'
    cfg '{}'; go ;;
  bg-off)      mk 12; cfg "{$L20,\"compaction\":{\"background\":false}}"; go ;;
  auto-off)    mk 12; cfg "{$L20,\"compaction\":{\"auto\":false}}"; go ;;
  buffer-pct)  mk 12; cfg "{$L20,\"compaction\":{\"buffer\":\"50%\"}}"; go ;;
  buffer-num)  mk 12; cfg "{$L20,\"compaction\":{\"buffer\":5000}}"; go ;;
  keep-small)  mk 12; cfg "{$L20,\"compaction\":{\"keep\":{\"tokens\":500}}}"; go ;;
  keep-zero)   mk 12; cfg "{$L20,\"compaction\":{\"keep\":{\"tokens\":0}}}"; go ;;
  agent-request) mk 8; cfg "{$L20,\"agents\":{\"compaction\":{\"system\":\"CUSTOM-COMPACTION-SYSTEM-MARKER\",\"request\":{\"headers\":{\"x-probe-summary\":\"1\"},\"body\":{\"max_tokens\":777,\"max_completion_tokens\":778,\"reasoning_effort\":\"low\",\"chat_template_kwargs\":{\"enable_thinking\":false}}}}}}"; go ;;
  agent-model) mk 8; cfg "{$L20,\"agents\":{\"compaction\":{\"model\":\"summ/summ-model\"}},\"_providers\":{\"summ\":{\"name\":\"Summary endpoint\",\"package\":\"@opencode/ai/providers/openai-compatible\",\"settings\":{\"baseURL\":\"http://127.0.0.1:$port/summ/v1\",\"apiKey\":\"stub\"},\"models\":{\"summ-model\":{\"name\":\"Summ\",\"modelID\":\"summ-wire-id\",\"capabilities\":{\"tools\":true,\"input\":[\"text\"],\"output\":[\"text\"]},\"limit\":{\"context\":20000,\"output\":1500},\"body\":{\"chat_template_kwargs\":{\"enable_thinking\":false}}}}}}}"; go ;;
  ends-first)  mk 5; cfg "{$L20}"; go ;;                                   # summary completed, run ends before the threshold
  cancel-on-exit) mk 5 '{"summary":[{"delay_body":40}]}'; cfg "{$L20}"; go ;;   # summary still streaming when the run ends
  turn-end)    mk 2 '{"final":"PROBE-FINAL"}'                                # threshold for the background summary is crossed only by the final answer's own usage
    python3 - "scripts/$name.json" <<'PY'
import json, sys
s = json.load(open(sys.argv[1])); s["chat"][-1]["usage"] = {"prompt_tokens": 7937, "completion_tokens": 2500}
s["summary"] = [{"delay_body": 20}]; json.dump(s, open(sys.argv[1], "w"), indent=1)
PY
    cfg "{$L20}"; P2="Continue." go ;;
  header-timeout-setting) mk 6 '{"summary":[{"delay_headers":8}]}'; cfg "{$L20,\"_provider_settings\":{\"headerTimeout\":3000}}"; TMO=240 go ;;
  summary-length) mk 8 '{"summary":[{"finish":"length"}]}'; cfg "{$L20}"; go ;;
  summary-bad-template) mk 8 '{"summary":[{"text":"I will not use the template."}]}'; cfg "{$L20}"; go ;;
  overflow)    mk 8 '{"chat_at":{"3":{"status":400,"error":"the request exceeds the available context size, try increasing it"}}}'; cfg "{$L20}"; go ;;
  overflow-auto-off) mk 8 '{"chat_at":{"3":{"status":400,"error":"the request exceeds the available context size, try increasing it"}}}'; cfg "{$L20,\"compaction\":{\"auto\":false}}"; go ;;
  serial-short) mk 8 '{"chat_at":{"4":{"delay_body":6},"5":{"delay_body":1}},"summary":[{"pre_slot_delay":0.5,"delay_body":10},{}]}'; cfg "{$L20}"; SERIAL=serial go ;;
  parallel-short) mk 8 '{"chat_at":{"4":{"delay_body":6},"5":{"delay_body":1}},"summary":[{"pre_slot_delay":0.5,"delay_body":10},{}]}'; cfg "{$L20}"; go ;;
  agent-model-same) # the summary goes to a second MODEL ENTRY of the same provider: same endpoint, same wire model id, own output limit and body
    mk 8; cfg "{$L20,\"agents\":{\"compaction\":{\"model\":\"local-qwen38/qwen38-summary\"}},\"_provider_models\":{\"qwen38-summary\":{\"name\":\"Summary profile\",\"modelID\":\"local-qwen38\",\"capabilities\":{\"tools\":true,\"input\":[\"text\"],\"output\":[\"text\"]},\"limit\":{\"context\":20000,\"output\":1500},\"body\":{\"temperature\":0.2,\"chat_template_kwargs\":{\"enable_thinking\":false}}}}}"; go ;;
  bg-off-keep) mk 12; cfg "{$L20,\"compaction\":{\"background\":false,\"keep\":{\"tokens\":700}}}"; go ;;
  fell-behind|tail-too-long|fell-behind-inflight) python3 mkspecial.py "$name" > "scripts/$name.json"; cfg '{}'; LOGLEVEL=all go ;;
  real131k-bg-off) cp scripts/real131k.json "scripts/$name.json" 2>/dev/null || { echo "run real131k first" >&2; exit 2; }
    cfg '{"compaction":{"background":false}}'; go ;;
  statefile2|statefile3)  python3 mkspecial.py "$name" > "scripts/$name.json"; cfg "{$L20}"; go ;;
  cache-ttl)   # background summaries are skipped when the last assistant message is older than cache.ttl minus 30 s
    mk 7 '{"chat_extra":{"delay_body":6}}'; cfg "{$L20,\"_provider_settings\":{\"cache\":{\"ttl\":\"35s\"}}}"; go ;;
  cache-ttl-control) mk 7 '{"chat_extra":{"delay_body":6}}'; cfg "{$L20}"; go ;;   # same pacing, default ttl
  statefile-pre) python3 mkspecial.py statefile-slow > "scripts/$name.json"; cfg "{$L20,\"instructions\":[\"STATE.md\"]}"; PROBE_STATE0="STATE-MARKER-0: initial state" go ;;
  fell-behind-default-log) python3 mkspecial.py fell-behind > "scripts/$name.json"; cfg '{}'; LOGFLAGS="" go ;;   # no --print-logs / --log-level
  statefile|statefile-slow)   # an instruction file that the agent itself rewrites: is its current content in the context after compaction?
    python3 mkspecial.py "$name" > "scripts/$name.json"; cfg "{$L20,\"instructions\":[\"STATE.md\"]}"; go ;;
  *) echo "unknown probe $name" >&2; exit 2 ;;
esac
