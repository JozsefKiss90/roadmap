import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { commandStdout, runSandboxed } from '../../../agentkit/src/run/sandbox.ts';
import { check, child, configPath, hash, json, pins, quiet } from './profile.mjs';
import { Gate } from './gate.mjs';

const expected = json(join(child, configPath));
const sampling = expected.providers['local-qwen38'].models['qwen38-27b'].body;
const providerModel = 'local-qwen38';
const modelPins = pins().tools.filter(tool => tool.name === 'Qwen3.8 27B UD-Q4_K_M');
check(modelPins.length === 1, 'missing or ambiguous model pin');
const pinnedModel = modelPins[0].path.replace(/^~/, homedir());

// llama.cpp may identify the loaded GGUF by its absolute path. Match only
// the same pinned file checked at service admission, never an arbitrary basename.
export function responseIdentity(actual, requested) {
  if (requested !== providerModel) return 'mismatch';
  if (actual === providerModel) return 'provider-id';
  return actual === pinnedModel ? 'pinned-file' : 'mismatch';
}

function canaryEvidence(reply, requested) {
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
  const finish = reply?.choices?.[0]?.finish_reason;
  return { identity: responseIdentity(reply?.model, requested),
    finish: ['stop', 'length'].includes(finish) ? finish : 'unexpected',
    input: count(reply?.usage?.prompt_tokens), generated: count(reply?.usage?.completion_tokens) };
}

export function validateCanary(reply, requested) {
  const evidence = canaryEvidence(reply, requested);
  check(evidence.identity !== 'mismatch', 'canary model mismatch');
  check(evidence.input > 0, 'canary prompt usage mismatch');
  check(evidence.generated === 1, 'canary completion usage mismatch');
  const message = reply.choices?.[0]?.message;
  check(evidence.finish !== 'unexpected' && Array.isArray(reply.choices) && reply.choices.length === 1 &&
    message?.role === 'assistant' && !message.function_call &&
    (message.tool_calls == null || (Array.isArray(message.tool_calls) && !message.tool_calls.length)), 'canary response mismatch');
  return evidence;
}
export function effective(sources, home) {
  const dir = join(home, '.config/opencode');
  check(isDeepStrictEqual(sources.map(s => [s.type, s.path]), [
    ['document', join(dir, 'opencode.json')], ['directory', dir],
  ]), 'unexpected configuration source');
  const wanted = structuredClone(expected);
  wanted.model = { providerID: 'local-qwen38', model: 'qwen38-27b' };
  wanted.providers['local-qwen38'].settings.apiKey = '***';
  check(isDeepStrictEqual(sources[0].info, wanted), 'effective configuration mismatch');
  return { sources: ['.config/opencode/opencode.json', '.config/opencode'], fingerprint: hash(JSON.stringify(wanted)) };
}

export function readiness(key, processes, args) {
  check(key?.trim(), 'missing credential');
  check(!/^(firefox|chrome|chromium)(-bin)?$/m.test(processes), 'browser busy');
  const flag = name => args[args.indexOf(name) + 1];
  check(flag('--spec-type') === 'draft-mtp', 'missing MTP');
  check(flag('--cache-ram') === '32768', 'cache mismatch');
  check([flag('--ctx-size'), flag('-c')].includes('131072'), 'context mismatch');
  check(args.includes(pinnedModel), 'model mismatch');
}

function service(config) {
  const run = (bin, ...args) => execFileSync(bin, args, { timeout: 65000, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const pid = run('systemctl', '--user', 'show', '-p', 'MainPID', '--value', 'llama-qwen38').trim();
  check(/^[1-9]\d*$/.test(pid), 'inactive service');
  const args = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
  readiness(process.env.LLAMA_API_KEY, run('ps', '-eo', 'comm='), args);
  run(...config.health.command);
}

function wire(body, marker) {
  check(body.model === providerModel && body.stream === true &&
    Object.entries(sampling).every(([k, v]) => body[k] === v), 'provider drift');
  const names = body.tools.map(t => t.function.name);
  check(['read', 'write', 'edit', 'shell'].every(n => names.includes(n)), 'missing tools');
  check(body.messages.some(m => m.role === 'user' && typeof m.content === 'string' && m.content.includes(marker)), 'missing instructions');
  // Only these schemas reach the model; in particular, no opaque batched calls or subagents.
  body.tools = body.tools.filter(t => ['read', 'write', 'edit', 'shell'].includes(t.function.name));
  check(Object.keys(body).every(k => ['messages', 'tools', 'stream', 'stream_options', 'model',
    'max_completion_tokens', 'max_tokens', ...Object.keys(sampling)].includes(k)), 'unexpected provider field');
  check(!(body.max_tokens && body.max_completion_tokens), 'ambiguous cap');
  const requested = body.max_completion_tokens ?? body.max_tokens ?? 16384;
  delete body.max_completion_tokens;
  delete body.stream_options;
  body.stream = false;
  return requested;
}

// Buffer a complete bounded completion so tools cannot execute ahead of the checkpoint.
function stream(reply, completion) {
  const { id, created, usage, choices } = completion;
  const { message, finish_reason } = choices[0];
  message.tool_calls?.forEach((call, index) => { call.index = index; });
  reply.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const [delta, finish] of [[message, null], [{}, finish_reason]]) {
    reply.write(`data: ${JSON.stringify({ id, created, model: providerModel, object: 'chat.completion.chunk',
      choices: [{ index: 0, delta, finish_reason: finish }], usage: finish ? usage : undefined })}\n\n`);
  }
  reply.end('data: [DONE]\n\n');
}

export async function dispatch({ config, state, packet, save, restore, dispatched, inspect = service, sandbox = runSandboxed,
  endpoint = 'http://127.0.0.1:8081', credential = process.env.LLAMA_API_KEY }) {
  const dir = mkdtempSync('/tmp/opencode/jlcp-');
  const socket = join(dir, 'gate');
  const abort = new AbortController();
  const reserve = pins().reserve;
  let gate, busy = false, phase = 'closed', deadline, failure, timer, verify;
  const stop = reason => {
    failure ??= reason;
    abort.abort();
  };
  const post = async (path, body) => {
    const response = await fetch(endpoint + path, { method: 'POST', redirect: 'error',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` },
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(phase === 'canary' ? 60000 : 2700000)]),
      body: JSON.stringify(body) });
    check(response.ok, `provider ${response.status}`);
    return response.json();
  };
  const server = createServer(async (req, res) => {
    if (busy || phase === 'closed' || failure) {
      res.writeHead(409).end();
      state.rejectedDispatch ??= { phase, busy, priorFailure: Boolean(failure),
        route: req.method === 'POST' && req.url === '/v1/chat/completions' ? 'chat' : 'other' };
      stop(busy ? 'concurrent dispatch' : 'dispatch outside active phase');
      return;
    }
    busy = true;
    const began = Date.now();
    try {
      check(req.method === 'POST' && req.url === '/v1/chat/completions' &&
        req.headers.authorization === `Bearer ${credential}`, 'provider route or credential');
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        check(raw.length <= 4 << 20, 'oversize request');
      }
      const body = JSON.parse(raw);
      if (phase === 'canary') {
        wire(body, 'jlcp-canary');
        const reply = await post(req.url, { model: body.model, ...sampling, stream: false, max_tokens: 1,
          messages: [{ role: 'user', content: 'jlcp-canary' }] });
        state.canary = { ...canaryEvidence(reply, body.model), ms: Date.now() - began };
        save();
        validateCanary(reply, body.model);
        phase = 'closed';
        // The admission transaction is complete at one token. A length finish
        // would ask OpenCode to continue it. Send a terminal acknowledgement
        // only after validation; retain real usage and finish in the receipt.
        stream(res, { ...reply, choices: [{ message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }] });
        return;
      }
      const requested = wire(body, packet.instructions);
      check(body.messages.some(m => m.role === 'user' && m.content.includes(packet.task.prompt.trim())), 'missing ticket');
      gate.results(body.messages);
      const summary = /summari[sz]e the conversation|provide a detailed prompt for continuing/i.test(JSON.stringify(body.messages.at(-1)));
      const { prompt } = await post('/apply-template', body);
      check(typeof prompt === 'string' && prompt.length > 0, 'template unavailable');
      const { tokens } = await post('/tokenize', { content: prompt, add_special: true, parse_special: true });
      check(Array.isArray(tokens), 'tokenizer unavailable');
      state.remaining.seconds = (deadline - Date.now()) / 1000;
      body.max_tokens = gate.reserveRequest(tokens.length, requested, hash(JSON.stringify(body)));
      const reply = await post(req.url, body);
      gate.settle(reply.usage, summary, Date.now() - began);
      check(responseIdentity(reply.model, body.model) !== 'mismatch', 'completion model mismatch');
      check(reply.choices?.length === 1, 'unexpected completion');
      gate.tools(reply.choices[0].message.tool_calls ?? []);
      stream(res, reply);
    } catch (error) {
      // Do not persist upstream text, request JSON or syntax errors with input fragments.
      stop(error.constructor === Error && /^[a-zA-Z0-9 ,_-]{1,80}$/.test(error.message) ? error.message : 'dispatch interrupted');
      res.writeHead(400).end();
    } finally { busy = false; }
  });
  server.listen(socket);
  await once(server, 'listening');
  return {
    socket, signal: abort.signal,
    async prepare(paths, relay) {
      inspect(config);
      const run = async (command, input) => {
        const result = await sandbox(config.policy, paths, relay, command, { timeoutSeconds: 90, input, terminate: abort.signal });
        check(!failure && result.status === 0 && !result.timedOut, failure ?? `sandbox probe: ${command[0]}`);
        return commandStdout(result);
      };
      state.config = effective(JSON.parse(await run(['opencode', 'debug', 'config', '--standalone'])), paths.home);
      check(readFileSync(join(paths.workspace, 'AGENTS.md'), 'utf8').trimEnd() === packet.instructions, 'instruction drift');
      await run(['graphify', 'query', 'factory', '--budget', '300']);
      await run(['sed', '-n', '1,2p', 'AGENTS.md']);
      await run([quiet]);
      verify = () => sandbox({ ...config.policy, pass_env: [], network: { endpoints: [] } }, paths, relay, [quiet],
        { timeoutSeconds: Math.min(reserve.seconds, (deadline - Date.now()) / 1000) });
      restore(paths.workspace);
      gate = new Gate({ state, workspace: paths.workspace, save, ranges: packet.ranges, reserve, dispatched });
      phase = 'canary';
      await run(json(join(child, 'arm.json')).command, 'jlcp-canary');
      check(state.canary && phase === 'closed', 'canary absent');
      save();
    },
    start() {
      check(gate && state.canary && !failure && !state.pending && state.remaining.seconds > reserve.seconds, 'not admitted');
      const duration = state.remaining.seconds - reserve.seconds;
      deadline = Date.now() + state.remaining.seconds * 1000;
      phase = 'task';
      timer = setTimeout(() => stop('time budget'), duration * 1000);
      state.launched = Date.now();
      save();
      return duration;
    },
    async stop() {
      phase = 'closed';
      clearTimeout(timer);
      state.remaining.seconds = Math.max(0, (deadline - Date.now()) / 1000);
      gate.progress();
      if (state.pending || busy) {
        stop('unsettled request');
        if (state.pending) state.missingUsage ||= 1;
      }
      if (!state.firstEdit) failure ??= 'no substantive implementation';
      if (!failure && state.remaining.seconds > 0) {
        const start = Date.now();
        const result = await verify();
        state.verification = { ms: Date.now() - start, exit: result.status };
        // A compiler failure is diagnosed independently by G-H1, never a free retry.
        if (result.timedOut || result.status === null) failure = 'verification interrupted';
        state.remaining.seconds = (deadline - Date.now()) / 1000;
      }
      if (state.remaining.seconds <= 0) failure ??= 'time budget';
      save();
      return failure ?? null;
    },
    close() {
      clearTimeout(timer);
      abort.abort();
      server.closeAllConnections();
      server.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
