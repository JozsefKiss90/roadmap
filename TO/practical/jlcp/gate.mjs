import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { check, hash, mutation, quiet } from './profile.mjs';

export function initial(stage) {
  const limits = mutation.stages[stage];
  return {
    remaining: { input: limits.logicalInputBudget, generated: limits.generatedStop, seconds: limits.timeoutSeconds },
    settled: 0, pending: null, firstEdit: null, reads: 0, repeated: 0, toolBytes: 0,
    peakContext: 0, missingUsage: 0, compactions: 0, summaryTokens: 0, summaryMs: 0,
  };
}

export function scopedFile(workspace, path) {
  const file = resolve(workspace, path);
  check(file.startsWith(workspace + '/') && !file.includes('/.git/') && !/\/\.env(?:\.|$)/.test(file), 'outside scope');
  check(!existsSync(file) || realpathSync(file) === file, 'symlink');
  return relative(workspace, file);
}

// Require stage-specific executable code, not just a changed mtime, comment or skeleton.
export function substantive(stage, file, before, after) {
  const code = s => s.replace(/\/\*[^]*?\*\/|\/\/[^\n]*/g, '').replace(/\s/g, '');
  const body = code(after);
  if (body === code(before) || /TODO|FIXME|thrownewError\(['"]notimplemented/i.test(body)) return false;
  switch (stage) {
    case '02': return /functionbipyramidParticles\(/.test(body) && /newFloat32Array\(/.test(body) && /return\{/.test(body);
    case '03': return file.endsWith('/factory.ts') && /bipyramidParticles\(/.test(body) &&
      /new(?:THREE\.)?BufferGeometry\(/.test(body) && /\.setAttribute\(/.test(body) && /\.dispose\(/.test(body);
    case '04': return /[0-9]/.test(body) && body.replace(/['"][^'"]*['"]/g, '') !== code(before).replace(/['"][^'"]*['"]/g, '');
    case '05': return /rez-bipyramid|rezBipyramid/i.test(body) && body.includes('L3.5');
    default: return false;
  }
}

export class Gate {
  constructor({ state, workspace, save, ranges = [], reserve, clock = Date.now, dispatched = new Set() }) {
    Object.assign(this, { state, workspace, save, reserve, clock, dispatched });
    this.before = new Map(state.allowed.map(path => [path, this.source(path)]));
    this.lines = new Map();
    this.calls = new Map();
    for (const { file, start, lines } of ranges) lines.forEach((s, i) => this.lines.set(`${file}:${i + start}`, hash(s)));
  }

  source(path) {
    const file = join(this.workspace, scopedFile(this.workspace, path));
    return existsSync(file) ? readFileSync(file, 'utf8') : '';
  }

  progress() {
    const s = this.state;
    if (!s.firstEdit) for (const [file, before] of this.before) {
      if (substantive(s.stage, file, before, this.source(file))) {
        s.firstEdit = { path: file, at: this.clock() };
        break;
      }
    }
    return !s.firstEdit && s.variant !== 'A' &&
      (s.reads >= 6 || s.remaining.input <= mutation.stages[s.stage].logicalInputBudget / 2);
  }

  // OpenCode resends history. Only charge and filter each new result once.
  results(messages) {
    for (const message of messages) {
      if (message.role !== 'tool') continue;
      const call = this.calls.get(message.tool_call_id);
      check(call, 'unknown tool result');
      if (!call.done) {
        this.state.toolBytes += Buffer.byteLength(JSON.stringify(message.content));
        if (call.file && this.state.variant !== 'A' && this.state.variant !== 'B') {
          check(typeof message.content === 'string', 'unsupported range result');
          const source = this.source(call.file).split('\n');
          call.filtered = message.content.split('\n').filter(line => {
            const m = /^(\d+): (.*)$/.exec(line);
            if (!m || m[2] !== source[Number(m[1]) - 1]) return true;
            const key = `${call.file}:${m[1]}`;
            const digest = hash(m[2]);
            if (this.lines.get(key) === digest) { this.state.repeated++; return false; }
            this.lines.set(key, digest);
            return true;
          }).join('\n') || 'Already supplied.';
        }
        call.done = true;
      }
      if (call.filtered !== undefined) message.content = call.filtered;
    }
    check([...this.calls.values()].every(c => c.done), 'missing tool result');
    this.progress();
  }

  reserveRequest(input, requested, digest) {
    const s = this.state, r = s.remaining;
    check(!s.pending && !s.missingUsage && s.lastDigest !== digest && !this.dispatched.has(digest), 'duplicate or unsettled request');
    check(Number.isSafeInteger(input) && input > 0 && input <= r.input - this.reserve.input, 'input budget');
    check(Number.isSafeInteger(requested) && requested > 0, 'output ceiling');
    const cap = Math.min(requested, 16384, r.generated - this.reserve.generated, 80000 - input, 131072 - input);
    check(cap > 0 && r.seconds > this.reserve.seconds, 'context, time or generation budget');
    r.input -= input;
    r.generated -= cap;
    s.pending = { input, cap, digest };
    this.dispatched.add(digest);
    this.save();
    return cap;
  }

  settle(usage, summary = false, elapsed = 0) {
    const s = this.state, p = s.pending;
    const input = usage?.prompt_tokens, generated = usage?.completion_tokens;
    if (!p || !Number.isSafeInteger(input) || !Number.isSafeInteger(generated) ||
        input <= 0 || generated < 0 || input > p.input || generated > p.cap) {
      s.missingUsage++;
      this.save();
      throw new Error('unreconciled usage');
    }
    s.remaining.input += p.input - input;
    s.remaining.generated += p.cap - generated;
    s.peakContext = Math.max(s.peakContext, input + generated);
    s.lastDigest = p.digest;
    s.pending = null;
    s.settled++;
    if (summary) { s.compactions++; s.summaryTokens += generated; s.summaryMs += elapsed; }
    this.save();
    check(!summary, 'unexpected summary');
  }

  // Inspect the entire generation before releasing even the first tool call.
  tools(calls) {
    const s = this.state;
    if (this.progress()) check(calls.length <= 1, 'implementation checkpoint');
    for (const call of calls) {
      const { name, arguments: args } = call.function;
      const a = JSON.parse(args);
      check(call.id && !this.calls.has(call.id), 'duplicate tool');
      const record = {};
      if (name === 'write' || name === 'edit') {
        const forced = this.progress();
        const path = scopedFile(this.workspace, a.path);
        check(s.allowed.includes(path) && (!forced || path === s.allowed[0]), 'edit scope');
        if (forced) check(!s.forcedEdit, 'no substantive implementation');
        if (forced) s.forcedEdit = true;
      } else if (name === 'shell' && a.command === quiet) {
        check(s.firstEdit && !a.workdir && !a.background, 'premature verification');
      } else {
        check(!this.progress(), 'implementation checkpoint');
        if (name === 'read') {
          record.file = scopedFile(this.workspace, a.path);
          check(!a.pages && (!a.limit || Number.isSafeInteger(a.limit) && a.limit > 0), 'invalid range');
          a.limit = Math.min(a.limit || 200, 200);
          call.function.arguments = JSON.stringify(a);
        } else {
          check(name === 'shell' && !a.workdir && !a.background && /^graphify query "[\w .:/-]{1,100}" --budget 300$/.test(a.command), 'denied tool');
        }
        s.reads++;
      }
      this.calls.set(call.id, record);
    }
    this.save();
  }
}
