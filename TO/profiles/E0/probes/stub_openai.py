"""A scripted OpenAI-compatible endpoint for the E0 probes (T-OCO-1): no model, no GPU, loopback only.

Each chat request is appended to --log as one JSON line (the request body as OpenCode sent it). The reply
follows --script, one entry per request in order (the last entry repeats):

  {"tool": "<tool name>", "args": {...}}   one tool call
  {"text": "<reply>"}                      a plain answer

A request that is not a chat turn (OpenCode's session-title request carries no tools) gets a short plain
reply and does not advance the script. Streaming requests are answered as SSE.

Usage: python3 stub_openai.py --port 18182 --log requests.jsonl --script script.json
"""
import argparse
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, required=True)
    p.add_argument("--log", required=True)
    p.add_argument("--script", required=True)
    a = p.parse_args()
    script = json.load(open(a.script))
    state = {"step": 0}
    lock = threading.Lock()

    class H(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _send(self, code, body, ctype="application/json"):
            data = body.encode()
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path.rstrip("/").endswith("/models"):
                return self._send(200, json.dumps({"object": "list", "data": [{"id": "stub", "object": "model"}]}))
            self._send(200, json.dumps({"status": "ok"}))

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            with lock:
                with open(a.log, "a") as fh:
                    fh.write(json.dumps(body) + "\n")
                chat = bool(body.get("tools"))
                entry = script[min(state["step"], len(script) - 1)] if chat else {"text": "probe"}
                if chat:
                    state["step"] += 1
            msg = {"role": "assistant", "content": entry.get("text", "")}
            finish = "stop"
            if "tool" in entry:
                msg = {"role": "assistant", "content": "", "tool_calls": [{"id": f"call_{state['step']}", "type": "function",
                       "function": {"name": entry["tool"], "arguments": json.dumps(entry["args"])}}]}
                finish = "tool_calls"
            usage = {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}
            now = int(time.time())
            if body.get("stream"):
                delta = {"role": "assistant", "content": msg["content"]}
                if "tool_calls" in msg:
                    delta = {"role": "assistant", "tool_calls": [dict(msg["tool_calls"][0], index=0)]}
                chunks = [{"id": "stub", "object": "chat.completion.chunk", "created": now, "model": "stub",
                           "choices": [{"index": 0, "delta": delta, "finish_reason": None}]},
                          {"id": "stub", "object": "chat.completion.chunk", "created": now, "model": "stub",
                           "choices": [{"index": 0, "delta": {}, "finish_reason": finish}], "usage": usage}]
                return self._send(200, "".join(f"data: {json.dumps(c)}\n\n" for c in chunks) + "data: [DONE]\n\n", "text/event-stream")
            self._send(200, json.dumps({"id": "stub", "object": "chat.completion", "created": now, "model": "stub",
                                        "choices": [{"index": 0, "message": msg, "finish_reason": finish}], "usage": usage}))

    server = ThreadingHTTPServer(("127.0.0.1", a.port), H)
    print(f"stub on 127.0.0.1:{a.port}", file=sys.stderr, flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
