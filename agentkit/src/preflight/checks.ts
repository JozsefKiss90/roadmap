/**
 * Preflight checks over a resolved OpenCode configuration (T-TOK-PF; TOK-SEC-01 (a)–(e), TOK-SEC-10).
 *
 * The input is what `opencode debug config` prints inside the run's sandbox: every configuration
 * source in precedence order, each document with its normalised contents. The checks are strict:
 * an unsafe setting in any source fails, whether or not a later source overrides it, and a source
 * outside the run's own home or workspace (such as the user's global configuration) fails item (a)
 * outright. That is the non-inheritance proof of TOK-SEC-10: it holds whatever the global
 * configuration says, because the global configuration is shown not to be read.
 */

export interface ConfigSource {
  type: string;
  path: string;
  info?: Record<string, unknown>;
}

export interface ItemResult {
  verdict: 'PASS' | 'FAIL';
  detail: string;
}

export interface ConfigCheck {
  /** Sources with paths relative to the run (`home/...`, `workspace/...`), or absolute if outside it. */
  sources: { type: string; path: string }[];
  /** For each top-level setting, the source that set it last (the one that wins). */
  winners: Record<string, string>;
  items: { a: ItemResult; b_config: ItemResult; c: ItemResult; d: ItemResult; e: ItemResult };
  non_inheritance: {
    global_permission_allow: 'absent' | 'present';
    push_or_mutation_allow: 'absent' | 'present';
    cloud_observer: 'absent' | 'present';
    cloud_compaction_or_agent: 'absent' | 'present';
    cloud_provider: 'absent' | 'present';
  };
}

export interface CheckContext {
  /** The run's private home and workspace on the host; sources must be inside one of them. */
  home: string;
  workspace: string;
  /** Words that mark a session observer, such as the session-memory plugin's name. */
  forbiddenTerms: string[];
}

const LOOPBACK = '127.0.0.1';

function hostOf(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

const trim = (dir: string) => dir.replace(/\/+$/, '');
const inside = (path: string, dir: string) => path === trim(dir) || path.startsWith(`${trim(dir)}/`);

function relativeToRun(path: string, ctx: CheckContext): string {
  if (inside(path, ctx.home)) return `home${path.slice(trim(ctx.home).length)}`;
  if (inside(path, ctx.workspace)) return `workspace${path.slice(trim(ctx.workspace).length)}`;
  return path;
}

const pass = (detail: string): ItemResult => ({ verdict: 'PASS', detail });
const fail = (detail: string): ItemResult => ({ verdict: 'FAIL', detail });
const result = (problems: string[], ok: string): ItemResult => (problems.length ? fail(problems.join('; ')) : pass(ok));

type Rule = { action?: unknown; resource?: unknown; effect?: unknown };
type ModelRef = { providerID?: unknown; model?: unknown };

/** Check the resolved configuration sources of one isolated profile. */
export function checkResolvedConfig(sources: ConfigSource[], ctx: CheckContext): ConfigCheck {
  const documents = sources.filter((s) => s.type === 'document' && s.info !== null && typeof s.info === 'object');
  const named = (s: ConfigSource) => relativeToRun(s.path, ctx);
  /** Every document's value for a top-level key, mapped. */
  const each = <T>(key: string, map: (value: unknown, from: string) => T[]): T[] =>
    documents.flatMap((doc) => {
      const value = (doc.info as Record<string, unknown>)[key];
      return value === undefined ? [] : map(value, named(doc));
    });

  // (a) Every source is the run's own; the winner of each setting is shown.
  const outside = sources.filter((s) => !inside(s.path, ctx.home) && !inside(s.path, ctx.workspace));
  const winners: Record<string, string> = {};
  for (const doc of documents) for (const key of Object.keys(doc.info as object)) if (key !== '$schema') winners[key] = named(doc);
  const a = outside.length
    ? fail(`configuration read from outside the run: ${outside.map((s) => s.path).join(', ')}`)
    : documents.length === 0
      ? fail('no configuration document was resolved: the profile was not found')
      : pass(`${documents.length} document(s), all in the run: ${documents.map(named).join(', ')}`);

  // (b), configuration half: no blanket allow, and no allow that grants push or any shell command.
  const rules = each('permissions', (v, from) => (Array.isArray(v) ? (v as Rule[]).map((r) => ({ ...r, from })) : []));
  const blanket = rules.filter((r) => r.effect === 'allow' && r.action === '*');
  const pushing = rules.filter(
    (r) => r.effect === 'allow' && ['shell', 'bash', '*'].includes(String(r.action)) && (r.resource === '*' || /git\s+push/.test(String(r.resource))),
  );
  const b_config = result(
    [...new Set([...blanket, ...pushing])].map((r) => `${r.from} allows ${String(r.action)} on ${String(r.resource)}`),
    `${rules.length} permission rule(s); none allows everything, push or any shell command`,
  );

  // (c) No session observer: no plugin or MCP server that names a forbidden term, and no remote MCP.
  const plugins = each('plugins', (v, from) => (Array.isArray(v) ? v.map((p) => ({ name: JSON.stringify(p), from })) : []));
  const servers = each('mcp', (v, from) =>
    Object.entries(((v as { servers?: Record<string, Record<string, unknown>> }).servers ?? {})).map(([name, s]) => ({
      name,
      text: JSON.stringify(s),
      url: s.url,
      enabled: s.enabled !== false,
      from,
    })),
  );
  const terms = ctx.forbiddenTerms.map((t) => t.toLowerCase());
  const observerProblems = [
    ...plugins.filter((p) => terms.some((t) => p.name.toLowerCase().includes(t))).map((p) => `${p.from} loads plugin ${p.name}`),
    ...servers.filter((s) => s.enabled && terms.some((t) => `${s.name} ${s.text}`.toLowerCase().includes(t))).map((s) => `${s.from} enables MCP server ${s.name}`),
    ...servers.filter((s) => s.enabled && s.url !== undefined && hostOf(s.url) !== LOOPBACK).map((s) => `${s.from} enables remote MCP server ${s.name}`),
  ];
  const c = result([...new Set(observerProblems)], `no session-observer plugin or MCP server (${plugins.length} plugin(s), ${servers.length} MCP server(s))`);

  // (e) Providers: only loopback; no automatic session sharing.
  const providers = new Map<string, { url: unknown; from: string }>();
  for (const [name, url, from] of each('providers', (v, from) =>
    Object.entries((v ?? {}) as Record<string, { settings?: { baseURL?: unknown } }>).map(([n, p]) => [n, p?.settings?.baseURL, from] as const),
  )) {
    providers.set(name, { url: url ?? providers.get(name)?.url, from });
  }
  const providerProblems = [...providers]
    .filter(([, p]) => hostOf(p.url) !== LOOPBACK)
    .map(([name, p]) => `${p.from} defines provider ${name} at ${p.url === undefined ? 'its built-in (cloud) address' : String(p.url)}`);
  const sharing = each('share', (v, from) => (v === 'auto' ? [`${from} shares sessions automatically`] : []));
  const e = result([...providerProblems, ...sharing], `${providers.size} provider(s), all at ${LOOPBACK}`);

  // (d) Every model the agent, its sub-agents or compaction would call is on a loopback provider.
  const refs: { ref: ModelRef; what: string; from: string }[] = [
    ...each('model', (v, from) => [{ ref: v as ModelRef, what: 'model', from }]),
    ...each('agents', (v, from) =>
      Object.entries((v ?? {}) as Record<string, { model?: ModelRef }>).flatMap(([name, agent]) => (agent?.model ? [{ ref: agent.model, what: `agent ${name}`, from }] : [])),
    ),
    ...each('compaction', (v, from) => ((v as { model?: ModelRef }).model ? [{ ref: (v as { model: ModelRef }).model, what: 'compaction', from }] : [])),
  ];
  const remote = refs.filter((r) => hostOf(providers.get(String(r.ref.providerID))?.url) !== LOOPBACK);
  const modelProblems = remote.map((r) => `${r.from}: ${r.what} uses ${String(r.ref.providerID)}/${String(r.ref.model)}, not a loopback provider`);
  if (!refs.some((r) => r.what === 'model')) modelProblems.push('no model is set, so OpenCode would choose a default provider');
  const d = result(modelProblems, `${refs.length} model reference(s), all on loopback providers`);

  return {
    sources: sources.map((s) => ({ type: s.type, path: named(s) })),
    winners,
    items: { a, b_config, c, d, e },
    non_inheritance: {
      global_permission_allow: blanket.length ? 'present' : 'absent',
      push_or_mutation_allow: pushing.length ? 'present' : 'absent',
      cloud_observer: observerProblems.length ? 'present' : 'absent',
      cloud_compaction_or_agent: remote.some((r) => r.what !== 'model') ? 'present' : 'absent',
      cloud_provider: providerProblems.length ? 'present' : 'absent',
    },
  };
}

/** Item (f): every path the agent tool stores data in must be inside the run (or the sandbox's private /tmp). */
export function checkStorePaths(output: string, ctx: CheckContext): ItemResult {
  const entries = output
    .split('\n')
    .map((l) => l.trim().split(/\s+/))
    .filter((p) => p.length >= 2 && (p[1] as string).startsWith('/')) as [string, string][];
  if (entries.length === 0) return fail('the store paths could not be read');
  const outside = entries.filter(([, path]) => !inside(path, ctx.home) && !inside(path, ctx.workspace) && !inside(path, '/tmp'));
  return outside.length
    ? fail(`stores outside the run: ${outside.map(([name, path]) => `${name} ${path}`).join(', ')}`)
    : pass(`${entries.length} store path(s), all in the run's home, workspace or private /tmp`);
}
