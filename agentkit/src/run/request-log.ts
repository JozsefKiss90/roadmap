/**
 * The request log (MET-RUN-07, MET-PRO-13): one line per HTTP request the agent sends to a
 * permitted endpoint, written to raw/requests.jsonl.
 *
 * The tap is passive. The forwarder pipes bytes as before; the tap is handed a copy of each chunk
 * and never writes to either socket, so the bytes the endpoint receives are the same with the log
 * on or off (MET-NFR-01). It follows HTTP/1.1 framing (Content-Length and chunked, keep-alive)
 * closely enough to tell where each request and response begins and ends. Anything it cannot
 * follow makes it stop parsing that connection and say so in one line; it never guesses.
 *
 * A line holds times, sizes, the HTTP status, how the exchange ended, the sampling and limit
 * fields the request body declares, counts of messages and tools, a sha256 of the system prompt,
 * and the response's own id and usage counters. It holds no prompt and no completion text.
 */
import { createHash } from 'node:crypto';

/** How one exchange ended. `run_ended` is an exchange still open when the forwarders stopped. */
export type RequestEnd = 'complete' | 'client_closed' | 'upstream_closed' | 'run_ended' | 'unparsed';

export interface RequestLine {
  /** Order of arrival at the forwarder, from 1, over all connections. */
  seq: number;
  /** Order of the connection that carried it. */
  connection: number;
  target: string;
  method: string;
  path: string;
  started_at: string;
  /** When the last byte of the request had been passed on. */
  request_sent_at: string | null;
  first_byte_at: string | null;
  ended_at: string;
  ended: RequestEnd;
  status: number | null;
  request_bytes: number;
  response_bytes: number;
  /** From the request body, when it is JSON. */
  body: {
    sha256: string;
    model: string | null;
    stream: boolean | null;
    messages: number | null;
    tools: number | null;
    system_sha256: string | null;
    /** The role of the last message. */
    last_role: string | null;
    /** The names of the configured markers whose text occurs in the last message. The text itself is not kept. */
    markers: string[];
    /** The sampling and limit fields the request itself declares: scalars only, by name. */
    declared: Record<string, string | number | boolean | null>;
  } | null;
  /** From the response, when it carries them: the server's id for the completion and its token usage. */
  response: { id: string | null; prompt_tokens: number | null; completion_tokens: number | null } | null;
  /** Why the tap stopped parsing, for `unparsed`. */
  note?: string;
}

/** Request-body fields that set sampling or limits. Only these names are copied, and only scalar values. */
export const DECLARED_FIELDS = [
  'temperature', 'top_p', 'top_k', 'min_p', 'typical_p', 'seed', 'max_tokens', 'max_completion_tokens', 'n_predict',
  'presence_penalty', 'frequency_penalty', 'repeat_penalty', 'repeat_last_n', 'mirostat', 'mirostat_tau', 'mirostat_eta',
  'dynatemp_range', 'dynatemp_exponent', 'xtc_probability', 'xtc_threshold', 'dry_multiplier',
  'reasoning_effort', 'reasoning_format', 'reasoning_budget', 'thinking_budget_tokens', 'parallel_tool_calls', 'tool_choice', 'cache_prompt', 'n_probs',
];
/** Object-valued fields whose scalar members are copied as `<field>.<member>`. */
const DECLARED_OBJECTS = ['chat_template_kwargs', 'reasoning', 'thinking', 'response_format'];

const scalar = (v: unknown): v is string | number | boolean | null => v === null || ['string', 'number', 'boolean'].includes(typeof v);

/** The text of a message's content, whether a string or a list of parts. */
function messageText(message: unknown): string {
  const content = (message as { content?: unknown } | null)?.content;
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((part) => (typeof (part as { text?: unknown })?.text === 'string' ? (part as { text: string }).text : '')).join('\n');
}

/**
 * What a request line keeps of a request body: counts, hashes and the declared sampling fields. Never text.
 * `markers` maps a name to a piece of text; a name is recorded when its text occurs in the last message.
 */
export function summariseBody(bytes: Buffer, markers: Record<string, string> = {}): RequestLine['body'] {
  let body: unknown;
  try {
    body = JSON.parse(bytes.toString('utf8'));
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const declared: Record<string, string | number | boolean | null> = {};
  for (const field of DECLARED_FIELDS) if (field in b && scalar(b[field])) declared[field] = b[field] as string | number | boolean | null;
  for (const field of DECLARED_OBJECTS) {
    const value = b[field];
    if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
    for (const [k, v] of Object.entries(value)) if (scalar(v)) declared[`${field}.${k}`] = v;
  }
  if (Array.isArray(b.stop)) declared['stop.count'] = b.stop.length;
  const messages = Array.isArray(b.messages) ? (b.messages as unknown[]) : null;
  const last = messages?.[messages.length - 1];
  const lastText = last === undefined ? '' : messageText(last);
  const system = messages?.filter((m): m is { role: string; content: unknown } => typeof m === 'object' && m !== null && (m as { role?: unknown }).role === 'system') ?? [];
  return {
    sha256: createHash('sha256').update(bytes).digest('hex'),
    model: typeof b.model === 'string' ? b.model : null,
    stream: typeof b.stream === 'boolean' ? b.stream : null,
    messages: messages ? messages.length : null,
    tools: Array.isArray(b.tools) ? b.tools.length : null,
    system_sha256: system.length ? createHash('sha256').update(JSON.stringify(system.map((m) => m.content))).digest('hex') : null,
    last_role: typeof (last as { role?: unknown } | undefined)?.role === 'string' ? (last as { role: string }).role : null,
    markers: Object.keys(markers).filter((name) => lastText.includes(markers[name] as string)).sort(),
    declared: Object.fromEntries(Object.keys(declared).sort().map((k) => [k, declared[k] as string | number | boolean | null])),
  };
}

/** Message framing as the tap reads it off one direction of a connection. */
class Framing {
  private head = Buffer.alloc(0);
  private mode: 'head' | 'length' | 'chunk-size' | 'chunk-data' | 'chunk-end' | 'trailers' | 'until-close' = 'head';
  private remaining = 0;
  private line = '';
  /** Called with the head's first line and headers once the head is complete. */
  onHead: (first: string, headers: Map<string, string>) => 'body' | 'no-body' = () => 'body';
  onBody: (chunk: Buffer) => void = () => {};
  onEnd: () => void = () => {};

  /** Feed bytes; throws if the framing cannot be followed. */
  push(input: Buffer): void {
    let data = input;
    while (data.length > 0) {
      if (this.mode === 'head') {
        this.head = Buffer.concat([this.head, data]);
        const end = this.head.indexOf('\r\n\r\n');
        if (end < 0) {
          if (this.head.length > 256 * 1024) throw new Error('a message head over 256 KiB');
          return;
        }
        const text = this.head.subarray(0, end).toString('latin1');
        data = this.head.subarray(end + 4);
        this.head = Buffer.alloc(0);
        const [first, ...lines] = text.split('\r\n');
        const headers = new Map<string, string>();
        for (const l of lines) {
          const i = l.indexOf(':');
          if (i > 0) headers.set(l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim());
        }
        const wantsBody = this.onHead(first ?? '', headers) === 'body';
        const encoding = (headers.get('transfer-encoding') ?? '').toLowerCase();
        const length = headers.get('content-length');
        if (!wantsBody) this.finish();
        else if (encoding.includes('chunked')) this.mode = 'chunk-size';
        else if (length !== undefined) {
          if (!/^\d+$/.test(length)) throw new Error('a Content-Length that is not a number');
          this.remaining = Number(length);
          if (this.remaining === 0) this.finish();
          else this.mode = 'length';
        } else if (encoding !== '') throw new Error(`transfer-encoding ${encoding}`);
        else this.bodyWithoutLength();
        continue;
      }
      if (this.mode === 'length' || this.mode === 'chunk-data') {
        const take = Math.min(this.remaining, data.length);
        this.onBody(data.subarray(0, take));
        this.remaining -= take;
        data = data.subarray(take);
        if (this.remaining === 0) {
          if (this.mode === 'length') this.finish();
          else this.mode = 'chunk-end';
        }
        continue;
      }
      if (this.mode === 'until-close') {
        this.onBody(data);
        return;
      }
      // Line-oriented states: a chunk size, the CRLF after a chunk, or trailers.
      const nl = data.indexOf('\n');
      if (nl < 0) {
        this.line += data.toString('latin1');
        if (this.line.length > 8192) throw new Error('a chunk line over 8 KiB');
        return;
      }
      const line = (this.line + data.subarray(0, nl).toString('latin1')).replace(/\r$/, '');
      this.line = '';
      data = data.subarray(nl + 1);
      if (this.mode === 'chunk-size') {
        const size = Number.parseInt(line.split(';')[0]?.trim() ?? '', 16);
        if (!Number.isFinite(size)) throw new Error('a chunk size that is not hexadecimal');
        this.remaining = size;
        this.mode = size === 0 ? 'trailers' : 'chunk-data';
      } else if (this.mode === 'chunk-end') {
        if (line !== '') throw new Error('no line end after a chunk');
        this.mode = 'chunk-size';
      } else if (line === '') this.finish();
    }
  }

  /** A body with neither length nor chunking: a request has none; a response runs until the connection closes. */
  protected bodyWithoutLength(): void {
    this.finish();
  }

  protected untilClose(): void {
    this.mode = 'until-close';
  }

  private finish(): void {
    this.mode = 'head';
    this.onEnd();
  }

  /** Whether bytes of a head have arrived without its end. */
  get inMessage(): 'partial-head' | 'other' {
    return this.mode === 'head' && this.head.length > 0 ? 'partial-head' : 'other';
  }
}

class ResponseFraming extends Framing {
  protected override bodyWithoutLength(): void {
    this.untilClose();
  }
}

interface Exchange {
  line: RequestLine;
  body: Buffer[];
  bodyBytes: number;
  /** The start and the end of the response body, for the id and the usage counters. */
  responseHead: string;
  responseTail: string;
}

const KEEP_BODY_BYTES = 64 * 1024 * 1024;
const iso = (ms: number) => new Date(ms).toISOString();

/** One sequence counter and one sink for all connections of a run. */
export class RequestLog {
  private seq = 0;
  private connections = 0;
  private readonly open = new Set<ConnectionTap>();
  private readonly write: (line: RequestLine) => void;
  private readonly now: () => number;
  private readonly markers: Record<string, string>;

  constructor(write: (line: RequestLine) => void, now: () => number = Date.now, markers: Record<string, string> = {}) {
    this.write = write;
    this.now = now;
    this.markers = markers;
  }

  /** A tap for one forwarded connection to `target` ("host:port"). */
  connection(target: string): ConnectionTap {
    const tap = new ConnectionTap(target, ++this.connections, () => ++this.seq, this.now, this.write, (t) => this.open.delete(t), this.markers);
    this.open.add(tap);
    return tap;
  }

  /** The forwarders are stopping: write a line for every exchange still open. */
  close(): void {
    for (const tap of [...this.open]) tap.end('run_ended');
  }
}

/** Follows one connection. `client*` are bytes and events from the agent's side, `upstream*` from the endpoint's. */
export class ConnectionTap {
  private readonly request = new Framing();
  private readonly response = new ResponseFraming();
  /** Requests whose responses have not ended, oldest first (HTTP/1.1 answers in order). */
  private readonly pending: Exchange[] = [];
  private current: Exchange | null = null;
  private dead = false;
  private headBytes = 0;
  private readonly target: string;
  private readonly index: number;
  private readonly nextSeq: () => number;
  private readonly now: () => number;
  private readonly write: (line: RequestLine) => void;
  private readonly done: (tap: ConnectionTap) => void;

  constructor(target: string, index: number, nextSeq: () => number, now: () => number, write: (line: RequestLine) => void, done: (tap: ConnectionTap) => void, markers: Record<string, string> = {}) {
    this.target = target;
    this.index = index;
    this.nextSeq = nextSeq;
    this.now = now;
    this.write = write;
    this.done = done;

    this.request.onHead = (first) => {
      const [method = '', path = ''] = first.split(' ');
      const t = this.now();
      this.current = {
        line: {
          seq: this.nextSeq(), connection: this.index, target: this.target, method, path: path.split('?')[0] ?? '',
          started_at: iso(t), request_sent_at: null, first_byte_at: null, ended_at: iso(t), ended: 'complete', status: null,
          request_bytes: 0, response_bytes: 0, body: null, response: null,
        },
        body: [], bodyBytes: 0, responseHead: '', responseTail: '',
      };
      this.pending.push(this.current);
      return 'body';
    };
    this.request.onBody = (chunk) => {
      const x = this.current;
      if (!x) return;
      x.bodyBytes += chunk.length;
      if (x.bodyBytes <= KEEP_BODY_BYTES) x.body.push(chunk);
    };
    this.request.onEnd = () => {
      const x = this.current;
      if (!x) return;
      x.line.request_sent_at = iso(this.now());
      x.line.body = x.bodyBytes > 0 && x.bodyBytes <= KEEP_BODY_BYTES ? summariseBody(Buffer.concat(x.body), markers) : null;
      x.body = [];
      this.current = null;
    };
    this.response.onHead = (first) => {
      const x = this.pending[0];
      const status = Number(/^HTTP\/\d(?:\.\d)? (\d{3})/.exec(first)?.[1]);
      if (!x) throw new Error('a response with no request before it');
      // 1xx is interim: the real response follows.
      if (status >= 100 && status < 200) return 'no-body';
      x.line.status = Number.isFinite(status) ? status : null;
      return x.line.method === 'HEAD' || status === 204 || status === 304 ? 'no-body' : 'body';
    };
    this.response.onBody = (chunk) => {
      const x = this.pending[0];
      if (!x) return;
      const text = chunk.toString('latin1');
      if (x.responseHead.length < 4096) x.responseHead += text.slice(0, 4096 - x.responseHead.length);
      x.responseTail = (x.responseTail + text).slice(-16384);
    };
    this.response.onEnd = () => {
      const x = this.pending[0];
      // An interim response ends its own head; the exchange goes on.
      if (!x || x.line.status === null) return;
      this.finish(x, 'complete');
    };
  }

  private guard(what: string, fn: () => void): void {
    if (this.dead) return;
    try {
      fn();
    } catch (error) {
      this.dead = true;
      const t = iso(this.now());
      const x = this.pending[0];
      const note = `${what}: ${(error as Error).message}`;
      const line: RequestLine = x
        ? { ...x.line, ended_at: t, ended: 'unparsed', note }
        : { seq: this.nextSeq(), connection: this.index, target: this.target, method: '', path: '', started_at: t, request_sent_at: null, first_byte_at: null, ended_at: t, ended: 'unparsed', status: null, request_bytes: 0, response_bytes: 0, body: null, response: null, note };
      this.pending.length = 0;
      this.write(line);
      this.done(this);
    }
  }

  clientData(chunk: Buffer): void {
    this.guard('request', () => {
      this.request.push(chunk);
      // Bytes are counted to the newest request: the one whose head or body they belong to. Bytes of a
      // head that is not complete yet wait for it.
      this.headBytes += chunk.length;
      const x = this.current ?? this.pending[this.pending.length - 1];
      if (x && this.request.inMessage !== 'partial-head') {
        x.line.request_bytes += this.headBytes;
        this.headBytes = 0;
      }
    });
  }

  upstreamData(chunk: Buffer): void {
    this.guard('response', () => {
      const x = this.pending[0];
      if (x) {
        if (x.line.first_byte_at === null) x.line.first_byte_at = iso(this.now());
        x.line.response_bytes += chunk.length;
      }
      this.response.push(chunk);
    });
  }

  /** A side closed, or the run ended. Every exchange still open ends here. */
  end(how: 'client_closed' | 'upstream_closed' | 'run_ended'): void {
    if (this.dead) return;
    this.dead = true;
    for (const x of this.pending.splice(0)) this.finish(x, how, true);
    this.done(this);
  }

  private finish(x: Exchange, how: RequestEnd, closing = false): void {
    if (!closing) this.pending.shift();
    const id = /"id"\s*:\s*"([^"]{1,200})"/.exec(x.responseHead)?.[1] ?? null;
    const last = (name: string) => {
      const all = [...x.responseTail.matchAll(new RegExp(`"${name}"\\s*:\\s*(\\d+)`, 'g'))];
      return all.length ? Number(all[all.length - 1]?.[1]) : null;
    };
    const prompt = last('prompt_tokens');
    const completion = last('completion_tokens');
    x.line.response = id === null && prompt === null && completion === null ? null : { id, prompt_tokens: prompt, completion_tokens: completion };
    x.line.ended = how;
    x.line.ended_at = iso(this.now());
    this.write(x.line);
  }
}

/** The lines of raw/requests.jsonl; a line that is not JSON (cut off at a kill) is dropped and counted. */
export function readRequestLog(text: string): { lines: RequestLine[]; unreadable: number } {
  const lines: RequestLine[] = [];
  let unreadable = 0;
  for (const raw of text.split('\n')) {
    if (raw.trim() === '') continue;
    try {
      lines.push(JSON.parse(raw) as RequestLine);
    } catch {
      unreadable += 1;
    }
  }
  return { lines: lines.sort((a, b) => a.seq - b.seq), unreadable };
}
