"""Scripted OpenAI-compatible endpoint for the OpenCode 2.4.5 compaction probes. No model, no GPU, loopback only.

Extended copy of TO/profiles/E0/probes/stub_openai.py. Differences:

* Requests are classified as
    summary  the last user message carries OpenCode's compaction instruction
    chat     any other request that offers tools
    other    no tools and not a summary (session title and the like)
  and each class is scripted separately:  {"chat": [...], "summary": [...], "other": [...]}.
  One entry is consumed per request of that class, in order; the last entry repeats.
* Entry fields (all optional):
    text            plain reply text
    tool, args      one tool call;  or  "tools": [{"tool":..., "args":...}, ...] for several
    usage           {"prompt_tokens": N, "completion_tokens": M}; default is an estimate of the real request
                    size (JSON characters / 4) and of the reply
    usage_add       number added to the estimated prompt_tokens
    pre_slot_delay  seconds to wait before the request even asks for the slot (orders two simultaneous arrivals)
    delay_headers   seconds to wait before the response headers are sent
    delay_body      seconds to wait between the headers and the reply body
    finish          finish_reason override (for example "length")
    status          answer with this HTTP status and an error body instead of a completion
    error           the error message for "status"
* --serial makes the endpoint single-slot: a request waits for the slot BEFORE its headers are sent.
* --events gets one JSON line per event: arrive, slot, headers, done, client_closed (with wall-clock and
  monotonic-relative times). A client that closes its connection during a delay is detected within 0.25 s.
* --log gets one JSON line per request: {"n", "kind", "t_arrive", "body"}.

Usage: python3 stub2.py --port 18201 --log requests.jsonl --events events.jsonl --script script.json [--serial]
"""
import argparse
import json
import select
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SUMMARY_MARKERS = ("Do not continue the task or call tools.",
                   "did not fill in the required summary template")
SUMMARY_TEXT = ("## Objective\n- STUB-SUMMARY-{n}: finish the probe task\n\n## Work State\n### Completed\n- (none)\n\n"
                "## Next Move\n1. (none)\n")


def msg_text(m):
    c = m.get("content")
    if isinstance(c, str):
        return c
    return "".join(p.get("text", "") for p in c or [] if isinstance(p, dict))


def classify(body):
    msgs = body.get("messages") or []
    last_user = next((m for m in reversed(msgs) if m.get("role") == "user"), None)
    if last_user is not None and msgs and msgs[-1] is last_user and any(k in msg_text(last_user) for k in SUMMARY_MARKERS):
        return "summary"
    return "chat" if body.get("tools") else "other"


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, required=True)
    p.add_argument("--log", required=True)
    p.add_argument("--events", required=True)
    p.add_argument("--script", required=True)
    p.add_argument("--serial", action="store_true")
    a = p.parse_args()
    script = json.load(open(a.script))
    steps = {"chat": 0, "summary": 0, "other": 0}
    count = {"n": 0}
    lock = threading.Lock()
    slot = threading.Lock()
    t0 = time.monotonic()

    def event(n, kind, ev, **kw):
        rec = {"n": n, "kind": kind, "event": ev, "t": round(time.monotonic() - t0, 3), "wall": round(time.time(), 3)}
        rec.update(kw)
        with lock:
            with open(a.events, "a") as fh:
                fh.write(json.dumps(rec) + "\n")

    class H(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, *args):
            pass

        def _closed(self):
            try:
                r, _, _ = select.select([self.connection], [], [], 0)
                if r and self.connection.recv(1, socket.MSG_PEEK) == b"":
                    return True
            except OSError:
                return True
            return False

        def _wait(self, seconds):
            """Sleep; return False as soon as the client has closed the connection."""
            end = time.monotonic() + seconds
            while True:
                if self._closed():
                    return False
                left = end - time.monotonic()
                if left <= 0:
                    return True
                time.sleep(min(0.25, left))

        def _send(self, code, body, ctype="application/json"):
            data = body.encode()
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(data)
            self.wfile.flush()
            self.close_connection = True

        def do_GET(self):
            if self.path.rstrip("/").endswith("/models"):
                return self._send(200, json.dumps({"object": "list", "data": [{"id": "stub", "object": "model"}]}))
            self._send(200, json.dumps({"status": "ok"}))

        def do_POST(self):
            raw = self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}"
            body = json.loads(raw)
            kind = classify(body)
            with lock:
                count["n"] += 1
                n = count["n"]
                seq = script.get(kind) or [{"text": "probe"}]
                entry = dict(seq[min(steps[kind], len(seq) - 1)])
                steps[kind] += 1
                k = steps[kind]
                with open(a.log, "a") as fh:
                    fh.write(json.dumps({"n": n, "kind": kind, "k": k, "path": self.path, "t_arrive": round(time.monotonic() - t0, 3), "body": body}) + "\n")
            est_prompt = len(json.dumps(body.get("messages", [])) + json.dumps(body.get("tools", []))) // 4
            event(n, kind, "arrive", k=k, path=self.path, model=body.get("model"), est_prompt=est_prompt, n_messages=len(body.get("messages", [])),
                  n_tools=len(body.get("tools") or []), max_tokens=body.get("max_tokens", body.get("max_completion_tokens")),
                  stream=bool(body.get("stream")))
            if entry.get("pre_slot_delay"):
                time.sleep(float(entry["pre_slot_delay"]))
            if a.serial:
                while not slot.acquire(timeout=0.25):
                    if self._closed():
                        event(n, kind, "client_closed", phase="queued")
                        self.close_connection = True
                        return
                event(n, kind, "slot")
            try:
                self._reply(n, kind, k, body, entry, est_prompt)
            except (BrokenPipeError, ConnectionResetError, OSError) as e:
                event(n, kind, "client_closed", phase="write", error=type(e).__name__)
                self.close_connection = True
            finally:
                if a.serial:
                    slot.release()

        def _reply(self, n, kind, k, body, entry, est_prompt):
            if not self._wait(float(entry.get("delay_headers", 0))):
                event(n, kind, "client_closed", phase="before_headers")
                self.close_connection = True
                return
            if "status" in entry:
                self._send(int(entry["status"]), json.dumps({"error": {"message": entry.get("error", "stub error"), "type": "stub_error"}}))
                event(n, kind, "done", status=int(entry["status"]))
                return
            text = entry.get("text")
            if text is None and kind == "summary":
                text = SUMMARY_TEXT.format(n=k)
            calls = entry.get("tools") or ([{"tool": entry["tool"], "args": entry.get("args", {})}] if "tool" in entry else [])
            tool_calls = [{"id": f"call_{n}_{i}", "type": "function",
                           "function": {"name": c["tool"], "arguments": json.dumps(c.get("args", {}))}} for i, c in enumerate(calls)]
            finish = entry.get("finish") or ("tool_calls" if tool_calls else "stop")
            out_est = max(1, (len(text or "") + len(json.dumps(tool_calls))) // 4)
            usage = entry.get("usage") or {"prompt_tokens": est_prompt + int(entry.get("usage_add", 0)), "completion_tokens": out_est}
            usage = dict(usage)
            usage["total_tokens"] = usage["prompt_tokens"] + usage["completion_tokens"]
            now = int(time.time())
            if not body.get("stream"):
                msg = {"role": "assistant", "content": text or ""}
                if tool_calls:
                    msg["tool_calls"] = tool_calls
                if not self._wait(float(entry.get("delay_body", 0))):
                    event(n, kind, "client_closed", phase="before_body")
                    return
                self._send(200, json.dumps({"id": "stub", "object": "chat.completion", "created": now, "model": "stub",
                                            "choices": [{"index": 0, "message": msg, "finish_reason": finish}], "usage": usage}))
                event(n, kind, "done", usage=usage, finish=finish)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.flush()
            self.close_connection = True
            event(n, kind, "headers")

            def chunk(delta, fin=None, with_usage=False):
                c = {"id": "stub", "object": "chat.completion.chunk", "created": now, "model": "stub",
                     "choices": [{"index": 0, "delta": delta, "finish_reason": fin}]}
                if with_usage:
                    c["usage"] = usage
                self.wfile.write(f"data: {json.dumps(c)}\n\n".encode())
                self.wfile.flush()

            chunk({"role": "assistant", "content": ""})
            if not self._wait(float(entry.get("delay_body", 0))):
                event(n, kind, "client_closed", phase="streaming")
                return
            if text:
                chunk({"content": text})
            if tool_calls:
                chunk({"tool_calls": [dict(c, index=i) for i, c in enumerate(tool_calls)]})
            chunk({}, finish, with_usage=True)
            self.wfile.write(b"data: [DONE]\n\n")
            self.wfile.flush()
            event(n, kind, "done", usage=usage, finish=finish)

    class S(ThreadingHTTPServer):
        daemon_threads = True
        request_queue_size = 64

    server = S(("127.0.0.1", a.port), H)
    print(f"stub2 on 127.0.0.1:{a.port}", file=sys.stderr, flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
