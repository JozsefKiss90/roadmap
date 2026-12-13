import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RequestLog, readRequestLog, summariseBody, type RequestLine } from '../../src/run/request-log.ts';
import { startForwarders } from '../../src/run/sandbox.ts';
import type { ResolvedPolicy } from '../../src/run/isolate.ts';

/** A log whose clock advances one second per reading, so every time in a line is distinct and ordered. */
function logWithClock() {
  const lines: RequestLine[] = [];
  let t = Date.UTC(2026, 11, 13, 10, 0, 0);
  const log = new RequestLog((line) => lines.push(line), () => (t += 1000));
  return { log, lines };
}

const post = (body: string, path = '/v1/chat/completions') =>
  Buffer.from(`POST ${path} HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);

test('a request body is reduced to counts, hashes and its declared sampling fields: no text is kept', () => {
  const body = JSON.stringify({
    model: 'm',
    stream: true,
    temperature: 0.6,
    top_p: 0.95,
    max_tokens: 16384,
    chat_template_kwargs: { enable_thinking: true },
    messages: [{ role: 'system', content: 'SECRET-SYSTEM-TEXT' }, { role: 'user', content: 'SECRET-USER-TEXT' }],
    tools: [{ type: 'function' }, { type: 'function' }],
    stop: ['SECRET-STOP'],
  });
  const summary = summariseBody(Buffer.from(body));
  assert.deepEqual(summary?.declared, { 'chat_template_kwargs.enable_thinking': true, max_tokens: 16384, 'stop.count': 1, temperature: 0.6, top_p: 0.95 });
  assert.equal(summary?.messages, 2);
  assert.equal(summary?.tools, 2);
  assert.equal(summary?.model, 'm');
  assert.match(summary?.system_sha256 ?? '', /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(summary), /SECRET/);
  assert.equal(summariseBody(Buffer.from('not json')), null);
});

test('a complete exchange is one line with its times in order, its status and the usage the response reports', () => {
  const { log, lines } = logWithClock();
  const tap = log.connection('127.0.0.1:8080');
  const body = JSON.stringify({ model: 'm', temperature: 0.2, messages: [{ role: 'user', content: 'hi' }] });
  const bytes = post(body);
  tap.clientData(bytes.subarray(0, 30)); // split mid-head
  tap.clientData(bytes.subarray(30));
  assert.equal(lines.length, 0, 'nothing is written until the response ends');
  const reply = JSON.stringify({ id: 'chatcmpl-abc', choices: [], usage: { prompt_tokens: 1200, completion_tokens: 34 } });
  tap.upstreamData(Buffer.from(`HTTP/1.1 200 OK\r\nContent-Length: ${reply.length}\r\n\r\n${reply.slice(0, 10)}`));
  tap.upstreamData(Buffer.from(reply.slice(10)));
  assert.equal(lines.length, 1);
  const [line] = lines as [RequestLine];
  assert.deepEqual(
    { seq: line.seq, method: line.method, path: line.path, ended: line.ended, status: line.status, target: line.target },
    { seq: 1, method: 'POST', path: '/v1/chat/completions', ended: 'complete', status: 200, target: '127.0.0.1:8080' },
  );
  assert.deepEqual(line.response, { id: 'chatcmpl-abc', prompt_tokens: 1200, completion_tokens: 34 });
  assert.deepEqual(line.body?.declared, { temperature: 0.2 });
  assert.equal(line.request_bytes, bytes.length);
  const times = [line.started_at, line.request_sent_at, line.first_byte_at, line.ended_at].map((t) => Date.parse(t as string));
  assert.deepEqual([...times].sort((a, b) => a - b), times);
  assert.ok((times[3] as number) > (times[0] as number));
});

test('a streamed (chunked) response on a kept-alive connection: two requests, two lines, the last usage wins', () => {
  const { log, lines } = logWithClock();
  const tap = log.connection('h:1');
  const chunk = (s: string) => `${Buffer.byteLength(s).toString(16)}\r\n${s}\r\n`;
  for (const n of [1, 2]) {
    tap.clientData(post(JSON.stringify({ stream: true, messages: [] })));
    tap.upstreamData(Buffer.from('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n'));
    tap.upstreamData(Buffer.from(chunk(`data: {"id":"c${n}","choices":[{"delta":{"content":"x"}}]}\n\n`)));
    tap.upstreamData(Buffer.from(chunk(`data: {"id":"c${n}","choices":[],"usage":{"prompt_tokens":${n * 100},"completion_tokens":${n * 7}}}\n\n`) + chunk('data: [DONE]\n\n') + '0\r\n\r\n'));
  }
  assert.deepEqual(lines.map((l) => [l.seq, l.ended, l.response?.id, l.response?.prompt_tokens, l.response?.completion_tokens]), [
    [1, 'complete', 'c1', 100, 7],
    [2, 'complete', 'c2', 200, 14],
  ]);
});

test('an exchange cut short says which side ended it; its tokens are not invented', () => {
  const { log, lines } = logWithClock();
  const cancelled = log.connection('h:1');
  cancelled.clientData(post(JSON.stringify({ stream: true, messages: [] })));
  cancelled.upstreamData(Buffer.from('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n'));
  cancelled.end('client_closed');
  cancelled.end('upstream_closed'); // the other side's close follows and adds nothing
  const refused = log.connection('h:1');
  refused.clientData(post('{}'));
  refused.end('upstream_closed');
  const inFlight = log.connection('h:1');
  inFlight.clientData(post(JSON.stringify({ messages: [] })));
  log.close();
  assert.deepEqual(lines.map((l) => [l.seq, l.ended, l.status, l.first_byte_at === null, l.response]), [
    [1, 'client_closed', 200, false, null],
    [2, 'upstream_closed', null, true, null],
    [3, 'run_ended', null, true, null],
  ]);
});

test('bytes the tap cannot follow end parsing with one unparsed line and no exception', () => {
  const { log, lines } = logWithClock();
  const tap = log.connection('h:1');
  tap.clientData(Buffer.from('POST /x HTTP/1.1\r\nContent-Length: abc\r\n\r\n'));
  tap.clientData(Buffer.from('more bytes are ignored'));
  tap.end('client_closed');
  assert.equal(lines.length, 1);
  assert.equal(lines[0]?.ended, 'unparsed');
  assert.match(lines[0]?.note ?? '', /Content-Length/);
});

test('reading the log drops a line cut off at a kill and counts it', () => {
  const { log, lines } = logWithClock();
  log.connection('h:1').clientData(post('{}'));
  log.close();
  const text = `${JSON.stringify(lines[0])}\n{"seq":2,"ended":"comp`;
  const read = readRequestLog(text);
  assert.equal(read.lines.length, 1);
  assert.equal(read.unreadable, 1);
});

/** An upstream on loopback that records the exact bytes of every request body it receives. */
async function upstream(t: { after: (fn: () => void) => void }, handler: (req: IncomingMessage, res: ServerResponse, body: Buffer) => void) {
  const bodies: Buffer[] = [];
  const server: Server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (d: Buffer) => parts.push(d));
    req.on('end', () => {
      const body = Buffer.concat(parts);
      bodies.push(body);
      handler(req, res, body);
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.closeAllConnections());
  t.after(() => server.close());
  return { port: (server.address() as { port: number }).port, bodies };
}

function call(socketPath: string, body: string, abortAfterMs?: number): Promise<{ status: number | null; text: string }> {
  return new Promise((done) => {
    const req = request({ socketPath, path: '/v1/chat/completions', method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () => done({ status: res.statusCode ?? null, text }));
      res.on('error', () => done({ status: res.statusCode ?? null, text }));
    });
    req.on('error', () => done({ status: null, text: '' }));
    req.end(body);
    if (abortAfterMs !== undefined) setTimeout(() => req.destroy(), abortAfterMs);
  });
}

test('through the forwarder: the endpoint receives the same bytes with the log on, and a cancelled stream is recorded as cancelled', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'agentkit-reqlog-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const model = await upstream(t, (_req, res, body) => {
    const parsed = JSON.parse(body.toString()) as { hang?: boolean };
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: {"id":"cmpl-1","choices":[{"delta":{"content":"a"}}]}\n\n');
    if (parsed.hang) return; // never finishes: the client gives up
    res.end('data: {"id":"cmpl-1","choices":[],"usage":{"prompt_tokens":50,"completion_tokens":3}}\n\ndata: [DONE]\n\n');
  });
  const policy = { network: { endpoints: [{ host: '127.0.0.1', port: model.port }] } } as unknown as ResolvedPolicy;
  const lines: RequestLine[] = [];
  const stop = await startForwarders(policy, dir, () => {}, new RequestLog((l) => lines.push(l)));
  t.after(stop);
  const socket = join(dir, `${model.port}.sock`);
  const body = JSON.stringify({ model: 'm', temperature: 0.6, stream: true, messages: [{ role: 'user', content: 'ünïcode ✓' }] });

  const ok = await call(socket, body);
  assert.equal(ok.status, 200);
  assert.match(ok.text, /\[DONE\]/);
  assert.deepEqual(model.bodies[0], Buffer.from(body), 'the endpoint received the body byte for byte');

  await call(socket, JSON.stringify({ hang: true, messages: [] }), 150);
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(lines.map((l) => [l.seq, l.ended, l.status, l.response?.completion_tokens ?? null]), [
    [1, 'complete', 200, 3],
    [2, 'client_closed', 200, null],
  ]);
  assert.deepEqual(lines[0]?.body?.declared, { temperature: 0.6 });

  // A third request is in flight when the forwarders stop: it is written as run_ended.
  void call(socket, JSON.stringify({ hang: true, messages: [] }));
  await new Promise((r) => setTimeout(r, 150));
  stop();
  assert.deepEqual([lines[2]?.seq, lines[2]?.ended], [3, 'run_ended']);
});
