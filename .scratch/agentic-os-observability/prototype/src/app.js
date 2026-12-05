"use strict";
// Jarvis prototype: the page around the galaxy. Built from jarvis-layout.original.html, variant A
// (the reference grid): same regions, same copy, every state in the URL. Every clickable thing is
// a button. The centre's Network section is the three.js galaxy (galaxy.js).
const D = JSON.parse(document.getElementById('mock').textContent);
const MAP_URL = '../../../framework-map.html';
const SECTIONS = [['network', 'Network'], ['matrix', 'Matrix'], ['timeline', 'Timeline'], ['ranking', 'Ranking'], ['findings', 'Stack findings']];

// ---------------- state (all in the URL) ----------------
const P = new URLSearchParams(location.search);
const S = {
  state: P.get('state') === 'day1' ? 'day1' : 'mock',
  cat: P.get('cat') === 'hide' ? 'hide' : 'dim',
  section: SECTIONS.some(([k]) => k === P.get('section')) ? P.get('section') : 'network',
  focus: P.get('focus') || '', note: P.get('note') || '',
  legend: P.get('legend') === 'on' ? 'on' : 'off',
  theme: P.get('theme') === 'dark' ? 'dark' : 'light',
};
function setS(patch) {
  const prev = { ...S };
  Object.assign(S, patch);
  const q = new URLSearchParams();
  if (S.state !== 'mock') q.set('state', S.state);
  if (S.cat !== 'dim') q.set('cat', S.cat);
  if (S.section !== 'network') q.set('section', S.section);
  if (S.focus) q.set('focus', S.focus);
  if (S.note) q.set('note', S.note);
  if (S.legend === 'on') q.set('legend', 'on');
  if (S.theme === 'dark') q.set('theme', 'dark');
  history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);
  render(prev);
}

// ---------------- indexes ----------------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const byId = {};
D.tiers.forEach((t) => (byId[t.id] = { ...t, kind: 'tier' }));
D.clusters.forEach((c) => (byId[c.id] = { ...c, kind: 'cluster' }));
D.needs.forEach((n) => (byId[n.id] = { ...n, kind: 'need', tier: byId[n.cluster]?.tier }));
D.tools.forEach((t) => (byId[t.id] = { ...t, toolKind: t.kind, kind: 'tool' }));
const tiersAsc = [...D.tiers].sort((a, b) => a.id.localeCompare(b.id));
const adj = {};
D.edges.forEach((e) => { (adj[e.s] ||= []).push([e.t, e]); (adj[e.t] ||= []).push([e.s, e]); });
const servesByNeed = {};
D.edges.filter((e) => e.k === 'serves').forEach((e) => (servesByNeed[e.t] ||= []).push(e.s));
const groups = {};
D.edges.filter((e) => e.k === 'overlaps').forEach((e) => { (groups[e.g] ||= new Set()).add(e.s); groups[e.g].add(e.t); });
const metric = (id) => D.metrics[id] || [0, 0, false];
const maxToolDeg = Math.max(...D.tools.map((t) => metric(t.id)[0]));
const clusterOf = (id) => { const n = byId[id]; return !n ? null : n.kind === 'tool' || n.kind === 'need' ? n.cluster : n.kind === 'cluster' ? n.id : null; };
const short = (s, n = 34) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; }
const fmt = (n) => n.toLocaleString('en-GB');
const pad2 = (i) => String(i + 1).padStart(2, '0');
// a step of the violet ramp, from the full mark (0) to near the panel (1)
const ramp = (t) => `color-mix(in oklab, var(--mark) ${Math.round(100 - t * 72)}%, var(--panel))`;

// ---------------- the model for the current state ----------------
let M;
function model() {
  const mock = S.state === 'mock';
  const status = (id) => (mock && D.mock.status[id]) || 'catalogued';
  const live = (id) => (mock ? D.mock.live[id] : undefined);
  const implServing = (n) => (servesByNeed[n] || []).filter((t) => status(t) === 'implemented');
  const uncovered = D.needs.filter((n) => implServing(n.id).length === 0);
  const single = D.needs.filter((n) => implServing(n.id).length === 1);
  const dups = Object.entries(groups).map(([g, s]) => [g, [...s].filter((t) => status(t) === 'implemented')]).filter(([, s]) => s.length > 1);
  const counts = (pred) => {
    const c = { catalogued: 0, implemented: 0, retired: 0, attention: 0, total: 0 };
    D.tools.forEach((t) => { if (!pred(t)) return; c.total++; c[status(t.id)]++; if (live(t.id) === 'attention') c.attention++; });
    return c;
  };
  const all = counts(() => true);
  const coreTodo = D.tools.filter((t) => t.decision_class === 'Core v1' && status(t.id) === 'catalogued').length;
  const findings = [
    { rule: 'Uncovered need', sev: 'high', why: 'No implemented tool serves the need.', targets: uncovered.map((n) => n.id) },
    { rule: 'Single-tool need', sev: 'medium', why: 'One implemented tool serves the need; losing it uncovers it.', targets: single.map((n) => n.id) },
    { rule: 'Running duplicates', sev: 'medium', why: dups.length ? 'Implemented tools in one overlap group: ' + dups.map(([g]) => 'group ' + g).join(', ') + '.' : 'Implemented tools that share an overlap group.', targets: dups.flatMap(([, s]) => s) },
    { rule: 'Bridge', sev: 'low', why: 'Needs whose removal splits the graph.', targets: D.bridges },
    { rule: 'Possible overlap', sev: 'low', why: 'A similar pair with no shared overlap group (mock: no similarity data yet).', targets: D.mock.possible_overlap },
  ];
  const unlinked = D.tools.filter((t) => !metric(t.id)[0]).length;
  return { mock, status, live, implServing, all, counts, findings, coreTodo, unlinked, uncovered,
    lint: mock ? { errors: 0, findings: 1, todo: coreTodo } : { errors: 0, findings: 0, todo: coreTodo } };
}

// ---------------- glyphs: the kinds and marks, as the galaxy draws them ----------------
const KC = { tier: 'var(--k-tier)', cluster: 'var(--k-cluster)', need: 'var(--k-need)', tool: 'var(--k-tool)', note: 'var(--k-note)' };
function glyph(name, size = 12) {
  const v = (body) => `<svg class="glyph" width="${size}" height="${size}" viewBox="-7 -7 14 14" aria-hidden="true">${body}</svg>`;
  const icon = (d) => `<svg class="glyph" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
  switch (name) {
    case 'tier': return v(`<path d="M-5,4.5 L-2,-5.5 A6,6 0 0 1 2,-5.5 L5,4.5 Z" fill="${KC.tier}"/>`);
    case 'cluster': return v(`<rect x="-3.6" y="-3.6" width="7.2" height="7.2" fill="${KC.cluster}"/>`);
    case 'need': return v(`<path d="M0,-4.6L4.6,0L0,4.6L-4.6,0Z" fill="${KC.need}"/>`);
    case 'need-open': return v(`<path d="M0,-4.2L4.2,0L0,4.2L-4.2,0Z" fill="none" stroke="${KC.need}" stroke-width="1.5"/>`);
    case 'tool': return v(`<circle r="3.4" fill="${KC.tool}"/>`);
    case 'note': return v(`<path d="M0,-4.4L4.4,3.4L-4.4,3.4Z" fill="${KC.note}"/>`);
    case 'catalogued': return v(`<circle r="2" fill="${KC.tool}" opacity=".45"/>`);
    case 'implemented': return v(`<circle r="2.8" fill="${KC.tool}"/><circle r="5.2" fill="none" stroke="var(--mark)" stroke-width="1.4"/>`);
    case 'retired': return v(`<circle r="2.2" fill="${KC.tool}" opacity=".4"/><path d="M-3.4,-3.4L3.4,3.4M-3.4,3.4L3.4,-3.4" stroke="var(--mute)" stroke-width="1.4"/>`);
    case 'attention': return v(`<path d="M0,-4.4L4.6,3.6L-4.6,3.6Z" fill="var(--flare)"/>`);
    case 'active': return v(`<circle r="2.6" fill="var(--ink)"/>`);
    case 'idle': return v(`<circle r="2.4" fill="none" stroke="var(--mute)" stroke-width="1.3"/>`);
    case 'arrow': return icon('M3.5 8.5L8.5 3.5M4.5 3.5H8.5V7.5');
    case 'reset': return icon('M2.5 6a3.5 3.5 0 1 0 1-2.5M2.5 1.8v2h2');
    case 'note-doc': return icon('M3 1.5h4l2.5 2.5v6.5H3zM7 1.5V4h2.5M4.8 6.5h3M4.8 8.4h3');
  }
  return '';
}
const kindGlyph = (id, size) => {
  const n = byId[id];
  if (!n) return '';
  if (n.kind === 'need') return glyph(M.implServing(id).length ? 'need' : 'need-open', size);
  if (n.kind === 'tool') { const st = M.status(id); return glyph(st === 'implemented' ? 'implemented' : st === 'retired' ? 'retired' : 'catalogued', size); }
  return glyph(n.kind, size);
};
const KIND_NAME = { tool: 'Tool', need: 'Need', cluster: 'Cluster', tier: 'Tier' };
const liveName = (lv) => (lv === 'attention' ? 'in attention' : lv);

// the original's pills: filled for implemented, ghost for the rest, dashed for attention
function stateOf(id) {
  const n = byId[id];
  if (!n || n.kind !== 'tool') return '';
  const st = M.status(id), lv = M.live(id);
  return `<span class="pill ${st === 'implemented' ? 'filled' : 'ghost'}">${st}</span>${lv ? `<span class="pill ${lv === 'attention' ? 'dash' : ''}">${glyph(lv, 9)}${liveName(lv)}</span>` : ''}`;
}
// a segment meter: implemented share in violet, retired in grey
function meter(c, n = 20) {
  const t = c.total || 1;
  const on = c.implemented ? Math.max(1, Math.round(c.implemented / t * n)) : 0;
  const ret = c.retired ? Math.max(1, Math.round(c.retired / t * n)) : 0;
  return `<div class="meter" role="img" aria-label="${c.implemented} implemented, ${c.retired || 0} retired, of ${c.total}">${
    Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : i < on + ret ? 'ret' : ''}"></i>`).join('')}</div>`;
}

// ---------------- the frame ----------------
const app = document.getElementById('app');
app.innerHTML = `<div class="jv">
  <header class="region" data-region="strip" style="--i:0"></header>
  <nav class="region" data-region="tabs" aria-label="Sections" style="--i:1"></nav>
  <aside class="region" data-region="focus" aria-label="Focus" style="--i:2"></aside>
  <section class="region" data-region="centre" aria-label="Centre" style="--i:3"></section>
  <aside class="region" data-region="findings" aria-label="Stack findings" style="--i:4"></aside>
  <div class="lower">
    <section class="region" data-region="usage" aria-label="Usage" style="--i:5"></section>
    <section class="region" data-region="skills" aria-label="Skills catalogue" style="--i:6"></section>
    <section class="region" data-region="brain" aria-label="Brain observatory" style="--i:7"></section>
  </div>
  <section class="region" data-region="tiers" aria-label="Tiers" style="--i:8"></section>
</div>`;
const slot = (r) => app.querySelector(`[data-region=${r}]`);

function panel(title, body, { meta = '', end = '', bodyClass = '' } = {}) {
  return `<div class="rh"><h2>${title}</h2>${meta ? `<span class="meta">${meta}</span>` : ''}${end ? `<span class="end">${end}</span>` : ''}</div><div class="rb ${bodyClass}">${body}</div>`;
}
const mockTag = (t = 'mock') => `<span class="mock-tag">${t}</span>`;
const focusBtn = (id, inner, cls = 'lk') => `<button type="button" class="${cls}" data-focus="${esc(id)}">${inner}</button>`;
const cur = (id) => (S.focus === id ? 'aria-current="true"' : '');

// ---------------- regions ----------------
const R = {};
R.strip = () => {
  const c = M.all;
  const stat = (l, v, cls = '', g = '') => `<div class="stat ${cls}"><dt>${g}${l}</dt><dd>${v}</dd></div>`;
  return `<div class="topline"><span><b>jarvis</b> · agentic os · ~/vault</span>
      <span class="badge ${M.mock ? '' : 'day1'}">${M.mock ? 'mock later state' : 'day one'}</span><span class="sp"></span>
      <span>snapshot <b class="num">${esc(D.generated)}</b></span><span>lint <b class="num">${M.lint.errors}</b> err · <b class="num">${M.lint.findings}</b> find · <b class="num">${M.lint.todo}</b> to do</span></div>
    <div class="strip">
      <div class="brand"><h1>Jarvis</h1><p class="tag">// ${fmt(D.tools.length)} tools, one vault</p></div>
      <dl class="stats">
        ${stat('catalogued', fmt(D.tools.length), 'hi')}
        ${stat('implemented', c.implemented, '', glyph('implemented', 10))}
        ${stat('retired', c.retired, '', glyph('retired', 10))}
        ${stat('in attention', c.attention, c.attention ? 'warn' : '', c.attention ? glyph('attention', 10) : '')}
        ${stat('uncovered needs', `${M.uncovered.length}<span class="of">/${D.needs.length}</span>`, '', glyph('need-open', 10))}
        ${stat('unlinked tools', M.unlinked)}
      </dl>
    </div>`;
};
function promptText() {
  if (S.note) return `note <b>${esc(notePath(S.note))}</b>`;
  const sec = SECTIONS.find(([k]) => k === S.section)[1].toLowerCase();
  const f = byId[S.focus];
  return `${sec}${f ? ` · focus <b>${esc(S.focus.replace(/^tool:/, ''))}</b> ${esc(short(f.label, 40))}` : ' · nothing in focus'}`;
}
R.tabs = () => `<div class="steps" role="tablist" aria-label="Centre section">${SECTIONS.map(([k, l], i) =>
  `${i ? '<span class="arr" aria-hidden="true">→</span>' : ''}<button type="button" role="tab" id="tab-${k}" aria-selected="${S.section === k && !S.note}" tabindex="${S.section === k ? 0 : -1}" data-section="${k}"><span class="ix">${pad2(i)}</span>${l}</button>`).join('')}</div>
  <div class="prompt" aria-live="polite"><span class="who">jarvis</span><span class="gt">›</span><span class="txt">${promptText()}</span><i class="caret" aria-hidden="true"></i></div>
  <div class="hints" aria-hidden="true"><span><span class="key">1</span>–<span class="key">5</span> sections</span><span><span class="key">Esc</span> clear</span><span><span class="key">R</span> reset view</span></div>`;

function mapHref(id) {
  const n = byId[id];
  if (n.kind === 'tier') return `${MAP_URL}#tier=${id}`;
  if (n.kind === 'cluster') return `${MAP_URL}#cluster=${id}`;
  return `${MAP_URL}#cluster=${n.cluster}&select=${id}`;
}
function notePath(id) { const n = byId[id]; return n.kind === 'tool' ? n.note : `${n.kind === 'need' ? 'needs' : n.kind + 's'}/${id}.md`; }

function readings(id) {
  const n = byId[id], st = M.status(id), lv = M.live(id);
  const active = st !== 'implemented' ? '<span class="mute">— not implemented</span>' : n.presence === 'triggered' ? '<span class="mute">n/a, triggered tool</span>'
    : lv === 'active' ? `${glyph('active')} yes, seen running` : `${glyph('idle')} no`;
  const reason = D.mock.attention_reason[id] || '';
  const health = st !== 'implemented' ? '<span class="mute">— not checked</span>'
    : lv === 'attention' ? `${glyph('attention')} ${reason.startsWith('not checked') ? 'not checked' : 'fail'} <span class="mute">${esc(reason)}</span>` : 'pass';
  const rep = D.mock.replaced_by[id] && st === 'retired' ? `<dt>Replaced by</dt><dd>${focusBtn(D.mock.replaced_by[id], esc(byId[D.mock.replaced_by[id]].label))}</dd>` : '';
  return `<dl class="kv">
    <dt>Status</dt><dd>${st}${M.mock && D.mock.days[id] ? ` <span class="mute">· ${D.mock.days[id]} d since move</span>` : ''}</dd>
    <dt>Active</dt><dd>${active}</dd><dt>Health</dt><dd>${health}</dd>${rep}
    <dt>Kind</dt><dd>${esc(n.toolKind)}</dd><dt>Presence</dt><dd>${esc(n.presence)}</dd><dt>Decision</dt><dd>${esc(n.decision_class)}</dd></dl>`;
}
R.focus = () => {
  const id = S.focus, n = byId[id];
  if (!n) return panel('Focus', `<div class="empty enter">
      <p class="lead">Nothing in focus.</p>
      <p>Click a star, a cluster mark, a need, a tier card or a finding. Its status, the three state readings, its note and its place in the framework map show here.</p>
      <ul>
        <li>${glyph('implemented', 14)} Implemented tools stand above the stone.</li>
        <li>${glyph('catalogued', 14)} Catalogued tools lie on it, faint.</li>
        <li>${glyph('need-open', 14)} A hollow diamond is a need nothing serves.</li>
        <li><span class="key">Esc</span> clears the focus.</li>
      </ul></div>`);
  let body = `<div class="focus enter"><div class="fk">${kindGlyph(id)}<span>${KIND_NAME[n.kind]}</span><span class="sp"></span>${stateOf(id)}</div>
    <h3>${esc(n.label)}</h3><div class="ids">${esc(id)}${n.tier && n.kind !== 'tier' ? ' · ' + n.tier : ''}${n.cluster ? ' · ' + n.cluster : ''}</div>
    ${n.summary ? `<p class="summary">${esc(n.summary)}</p>` : ''}`;
  if (n.kind === 'tool') body += readings(id);
  else {
    const pred = n.kind === 'tier' ? (t) => t.tier === id : n.kind === 'cluster' ? (t) => t.cluster === id : (t) => (servesByNeed[id] || []).includes(t.id);
    const c = M.counts(pred);
    body += `${meter(c)}<div class="legend-line"><span><b>${c.implemented}</b>implemented</span><span><b>${c.retired}</b>retired</span><span><b>${c.catalogued}</b>catalogued</span>${c.attention ? `<span>${glyph('attention')} <b>${c.attention}</b>in attention</span>` : ''}</div>`;
    if (n.kind === 'need') {
      const by = M.implServing(id);
      body += `<p style="margin-top:14px">${by.length ? 'Served by ' + by.map((t) => focusBtn(t, esc(byId[t].label))).join(', ') : `${glyph('need-open')} <b>Uncovered</b>: no implemented tool serves it.`}</p>`;
    }
  }
  body += `<div class="actions"><button type="button" class="btn primary" data-open-note="${esc(id)}">${glyph('note-doc')}Open note</button>
    <a class="btn" href="${mapHref(id)}" target="_blank" rel="noopener">Framework map ${glyph('arrow')}</a></div>
    <p class="maplink">${esc(mapHref(id).replace(MAP_URL, 'framework-map.html'))}</p></div>`;
  return panel('Focus', body, { end: `<button type="button" class="lk cap" data-focus="">Clear ×</button>` });
};

function findingsBody(full) {
  const max = Math.max(1, ...M.findings.map((f) => f.targets.length));
  return M.findings.map((f, i) => {
    const shown = f.targets.slice(0, full ? 99 : 3);
    return `<div class="finding">
      <div class="head"><span class="gt">›</span><span class="rule">${f.rule}</span><span class="pill ${f.sev === 'high' ? 'filled' : f.sev === 'low' ? 'ghost' : ''}">${f.sev}</span><span class="v">${f.targets.length}</span></div>
      <span class="track"><i style="width:${f.targets.length / max * 100}%;animation-delay:${i * 50}ms"></i></span>
      ${full ? `<p class="why">${esc(f.why)}</p>` : ''}
      <div class="targets">${shown.map((t) => focusBtn(t, `${kindGlyph(t, 10)}<span>${esc(short(byId[t]?.label || t, full ? 40 : 24))}</span>`, 'chip')).join('')}${!full && f.targets.length > 3 ? `<span class="more">+${f.targets.length - 3} more</span>` : ''}${!f.targets.length ? '<span class="more">None.</span>' : ''}</div>
    </div>`;
  }).join('');
}
R.findings = () => panel('Stack findings', findingsBody(false), { meta: `${M.findings.reduce((s, f) => s + f.targets.length, 0)} targets`, end: `<button type="button" class="lk cap" data-section="findings">All →</button>` });

R.usage = () => {
  const lanes = [['agentic-os', 412], ['roadmap', 268], ['vault upkeep', 91], ['research', 64], ['other', 22]];
  const max = lanes[0][1], tot = lanes.reduce((s, [, v]) => s + v, 0);
  return panel('Usage', `<p class="sub">Tokens by lane, last 7 days, in thousands.</p><div class="bars">${lanes.map(([l, v], i) =>
    `<div class="rk"><span class="ix">${pad2(i)}</span><span class="nm"><span>${l}</span></span><span class="track"><i style="width:${v / max * 100}%;animation-delay:${i * 50}ms"></i></span><span class="v">${v}k</span></div>`).join('')}</div>`,
  { meta: `${tot}k tokens`, end: mockTag() });
};
R.skills = () => {
  const fam = (t) => /skill|command/i.test(t.toolKind);
  const all = D.tools.filter((t) => fam(byId[t.id]));
  const impl = all.filter((t) => M.status(t.id) === 'implemented');
  const list = impl.slice(0, 12).map((t, i) => `<button type="button" class="rk nobar" data-focus="${t.id}" ${cur(t.id)}>
    <span class="ix">${pad2(i)}</span><span class="nm"><span>${esc(t.label)}</span></span><span class="v k">${esc(byId[t.id].toolKind)}</span></button>`).join('');
  return panel('Skills catalogue', `<p class="sub">${impl.length} implemented of ${all.length} catalogued skills and commands, parsed from SKILL.md.</p>
    <div class="bars">${list || '<p class="sub">No skill is implemented yet. Promote one and it appears here.</p>'}</div>`,
  { meta: `${impl.length} / ${all.length}`, end: mockTag() });
};
R.brain = () => {
  const folders = [['tools', 214], ['daily', 188], ['projects', 80], ['inbox', 61], ['clusters', 57], ['needs', 33]];
  const total = folders.reduce((s, [, v]) => s + v, 0);
  const p = (r, t) => `${(r * Math.sin(t)).toFixed(1)},${(-r * Math.cos(t)).toFixed(1)}`;
  let a = 0, s = '';
  folders.forEach(([f, v], k) => {
    const span = v / total * Math.PI * 2, a0 = a + 0.035, a1 = a + span - 0.035, c = ramp(k / 6);
    s += `<path d="M${p(84, a0)}A84,84 0 ${span > Math.PI ? 1 : 0} 1 ${p(84, a1)}" fill="none" stroke="${c}" stroke-width="5"/>`;
    const n = Math.max(3, Math.round(v / 8));
    for (let i = 0; i < n; i++) {
      const t = a0 + (a1 - a0) * hash(f + i), r = 22 + 52 * Math.sqrt(hash('r' + f + i));
      s += `<circle cx="${(r * Math.sin(t)).toFixed(1)}" cy="${(-r * Math.cos(t)).toFixed(1)}" r="${i % 7 ? 1.5 : 2.7}" fill="${c}"/>`;
    }
    a += span;
  });
  for (let i = 0; i < 9; i++) { const t = hash('o' + i) * 6.283; s += `<circle cx="${(97 * Math.sin(t)).toFixed(1)}" cy="${(-97 * Math.cos(t)).toFixed(1)}" r="2.2" fill="none" stroke="var(--mute)" stroke-width="1"/>`; }
  const act = Array.from({ length: 36 }, (_, i) => { const h = Math.pow(hash('act' + i), 2.2); return `<i class="${h < 0.18 ? 'lo' : ''}" style="height:${Math.max(4, h * 100).toFixed(0)}%;animation-delay:${i * 12}ms"></i>`; }).join('');
  return panel('Brain observatory', `<div class="brain">
      <svg viewBox="-104 -104 208 208" role="img" aria-label="${total} pages in ${folders.length} folders, 41 orphans"><circle r="62" fill="none" stroke="var(--soft)" stroke-dasharray="2 3"/><circle r="20" fill="var(--sunk)" stroke="var(--soft)"/>${s}</svg>
      <div class="side">
        <div class="folders">${folders.map(([f, v], k) => `<span><i style="background:${ramp(k / 6)}"></i>${f}<em>${v}</em></span>`).join('')}</div>
        <dl class="bstats"><div><dt>pages</dt><dd>${total}</dd></div><div><dt>links</dt><dd>986</dd></div><div><dt>orphans</dt><dd>41</dd></div></dl>
      </div></div>
    <div class="activity" aria-hidden="true">${act}</div><div class="activity-cap"><span>vault activity, last 36 h</span><span>now</span></div>`,
  { meta: 'gbrain, else grep', end: mockTag() });
};
R.tiers = () => panel('Tiers', `<div class="tiers">${tiersAsc.map((t) => {
  const c = M.counts((x) => x.tier === t.id);
  return `<button type="button" class="tcard" data-focus="${t.id}" ${cur(t.id)}>
      <span class="top"><span class="code">${t.id}</span>${c.attention ? glyph('attention', 10) : ''}<span class="n"><b>${c.implemented}</b> / ${c.total}</span></span>
      <span class="lbl">${esc(t.label)}</span>${meter(c, 12)}</button>`;
}).join('')}</div>`, { meta: 'implemented of catalogued, by tier' });

// ---------------- centre ----------------
let galaxy = null, galaxyTried = false;
const galaxyHost = document.createElement('div');
galaxyHost.className = 'galaxy';

function arcPath(r0, r1, a0, a1) {
  const p = (r, a) => `${(r * Math.sin(a)).toFixed(1)},${(-r * Math.cos(a)).toFixed(1)}`, big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(r1, a0)}A${r1},${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 ${big} 0 ${p(r0, a0)}Z`;
}
let LAYOUT;
function layout() {
  if (LAYOUT) return LAYOUT;
  const pos = {}, wedges = [], arcs = [];
  const toolsByCluster = {}; D.tools.forEach((t) => (toolsByCluster[t.cluster] ||= []).push(t));
  const notesWedge = 0.2, gap = 0.012, total = 2 * Math.PI - notesWedge - gap * 9;
  const weight = (t) => D.tools.filter((x) => x.tier === t.id).length + 25, wsum = tiersAsc.reduce((s, t) => s + weight(t), 0);
  let a = 0;
  for (const t of tiersAsc) {
    const span = total * weight(t) / wsum, a0 = a, a1 = a + span; wedges.push({ id: t.id, a0, a1 });
    const cl = D.clusters.filter((c) => c.tier === t.id), cw = (c) => (toolsByCluster[c.id] || []).length + 3, csum = cl.reduce((s, c) => s + cw(c), 0);
    let b = a0;
    for (const c of cl) {
      const cs = span * cw(c) / csum, b0 = b, b1 = b + cs; arcs.push({ id: c.id, a0: b0, a1: b1 }); pos[c.id] = [(b0 + b1) / 2, 432];
      const ts = (toolsByCluster[c.id] || []).sort((x, y) => metric(y.id)[0] - metric(x.id)[0]);
      ts.forEach((tl, i) => {
        const d = metric(tl.id)[0], ang = b0 + (i + 0.5) / ts.length * (b1 - b0);
        pos[tl.id] = [ang, d ? 360 - 250 * Math.sqrt(d / maxToolDeg) - 20 * hash(tl.id) : 345 + 40 * hash(tl.id)];
      });
      b = b1;
    }
    a = a1 + gap;
  }
  wedges.push({ id: 'notes', a0: a, a1: a + notesWedge, notes: true });
  const maxNeed = Math.max(...D.needs.map((n) => metric(n.id)[0]));
  D.needs.forEach((n) => {
    const c = arcs.find((x) => x.id === n.cluster); const ang = c ? c.a0 + (c.a1 - c.a0) * (0.3 + 0.4 * hash(n.id)) : 0;
    pos[n.id] = [ang, 210 - 120 * (metric(n.id)[0] / maxNeed)];
  });
  return (LAYOUT = { pos, wedges, arcs });
}

function hoverHtml(id) {
  const n = byId[id];
  const st = n.kind === 'tool' ? `${M.status(id)}${M.live(id) ? ' · ' + liveName(M.live(id)) : ''}`
    : n.kind === 'need' ? (M.implServing(id).length ? `served by ${M.implServing(id).length}` : 'uncovered')
    : `${M.counts((t) => t.cluster === id).implemented} implemented of ${M.counts((t) => t.cluster === id).total}`;
  return `<div class="t">${esc(n.label)}</div><div class="s">${kindGlyph(id, 11)}<span>${KIND_NAME[n.kind]} · ${esc(id.replace(/^tool:/, ''))}</span></div><div class="s">${M.live(id) ? glyph(M.live(id), 11) : ''}${st}</div>`;
}
function ensureGalaxy() {
  if (galaxyTried) return galaxy;
  galaxyTried = true;
  const { pos, wedges, arcs } = layout();
  const nodes = [
    ...D.tools.map((t) => ({ id: t.id, kind: 'tool', a: pos[t.id][0], r: pos[t.id][1] })),
    ...D.needs.map((n) => ({ id: n.id, kind: 'need', a: pos[n.id][0], r: pos[n.id][1] })),
    ...D.clusters.filter((c) => pos[c.id]).map((c) => ({ id: c.id, kind: 'cluster', a: pos[c.id][0], r: pos[c.id][1] })),
  ];
  const w = wedges.map((x) => ({ ...x, html: x.notes ? `notes <b>0</b>` : `<b>${x.id}</b>${esc(short(byId[x.id].label, 24))}` }));
  galaxy = window.JarvisGalaxy ? window.JarvisGalaxy.create(galaxyHost, { wedges: w, arcs, nodes }, {
    onFocus: (id) => setS({ focus: id === S.focus ? '' : id }),
    labelOf: (id) => short(byId[id]?.label || id, 40),
    hoverHtml,
    theme: S.theme,
  }) : null;
  return galaxy;
}
const NODE_STATUS = { catalogued: 0, implemented: 1, retired: 2 };
const NODE_LIVE = { active: 1, idle: 2, attention: 3 };
function sceneState() {
  const nodes = {};
  D.tools.forEach((t) => {
    const st = M.status(t.id);
    nodes[t.id] = { status: NODE_STATUS[st], live: NODE_LIVE[M.live(t.id)] || 0, hidden: S.cat === 'hide' && st === 'catalogued' && S.focus !== t.id };
  });
  D.needs.forEach((n) => (nodes[n.id] = { status: M.implServing(n.id).length ? 1 : 0 }));
  D.clusters.forEach((c) => (nodes[c.id] = { status: M.counts((t) => t.cluster === c.id).implemented ? 1 : 0 }));
  const edges = D.edges.filter((e) => e.k === 'serves' && M.status(e.s) === 'implemented').map((e) => [e.s, e.t]);
  const f = byId[S.focus];
  const one = [], near = [];
  if (f && f.kind !== 'tier') {
    const hop = (adj[S.focus] || []).map(([b]) => b).filter((b) => byId[b] && byId[b].kind !== 'tier');
    hop.forEach((b) => one.push([S.focus, b]));
    hop.forEach((b) => (adj[b] || []).slice(0, 24).forEach(([c]) => { if (c !== S.focus && byId[c] && byId[c].kind !== 'tier') near.push([b, c]); }));
  }
  return { nodes, edges, one, near, focus: f ? S.focus : '', focusTier: f?.kind === 'tier' ? S.focus : '' };
}
// the big word at the lower left: what the galaxy is showing, like a chapter heading
function galaxyWord() {
  const f = byId[S.focus];
  if (!f) return `<div class="cap"><b>${M.all.implemented} / ${fmt(D.tools.length)}</b><span>implemented, nearer the centre is more authority</span></div><div class="w">Galaxy</div>`;
  const code = f.kind === 'tier' ? `${f.id} / ${tiersAsc[tiersAsc.length - 1].id}` : f.kind === 'tool' ? M.status(S.focus) : S.focus;
  return `<div class="cap"><b>${esc(code)}</b><span>${esc(short(f.label, 44))}</span></div><div class="w">${KIND_NAME[f.kind]}</div>`;
}
function galaxyChrome() {
  return `<div class="g-ctl g-late">
      <span class="lbl" id="cat-lbl">Catalogued</span>
      <div class="seg" role="group" aria-labelledby="cat-lbl"><button type="button" aria-pressed="${S.cat === 'dim'}" data-set="cat=dim">Dim</button><button type="button" aria-pressed="${S.cat === 'hide'}" data-set="cat=hide">Hide</button></div>
      <div class="seg"><button type="button" aria-pressed="${S.legend === 'on'}" data-set="legend=${S.legend === 'on' ? 'off' : 'on'}">Legend</button></div>
      <button type="button" class="btn" data-reset>${glyph('reset')}Reset</button>
    </div>
    <div class="g-legend hud g-late" aria-label="Legend" ${S.legend === 'off' ? 'hidden' : ''}>
      <div class="col"><span class="h">Kinds</span><div class="li">${glyph('tool', 13)}<span>Tool, a star</span></div><div class="li">${glyph('need', 13)}<span>Need, filled when served</span></div><div class="li">${glyph('cluster', 13)}<span>Cluster, at the rim</span></div><div class="li">${glyph('tier', 13)}<span>Tier, its wedge</span></div><div class="li">${glyph('note', 13)}<span>Free note</span></div></div>
      <div class="col"><span class="h">Status</span><div class="li">${glyph('implemented', 13)}<span>Implemented, raised</span></div><div class="li">${glyph('catalogued', 13)}<span>Catalogued, ${S.cat === 'hide' ? 'hidden' : 'faint'}</span></div><div class="li">${glyph('retired', 13)}<span>Retired</span></div><div class="li">${glyph('attention', 13)}<span>In attention</span></div><div class="li">${glyph('active', 13)}<span>Active</span></div><div class="li">${glyph('idle', 13)}<span>Idle</span></div></div>
    </div>
    <div class="g-word g-late">${galaxyWord()}</div>
    <div class="g-hint g-late">drag to turn · scroll to zoom<br>click to focus</div>`;
}

function fallbackNetwork() {
  const { pos, wedges } = layout(); let s = '';
  const xy = ([a, r]) => [r * Math.sin(a), -r * Math.cos(a)];
  wedges.forEach((w, i) => { s += `<path d="${arcPath(70, 440, w.a0, w.a1)}" fill="${i % 2 ? '#1E1A36' : '#1A1730'}" stroke="#2B2746" ${w.notes ? '' : `data-focus="${w.id}" style="cursor:pointer"`}/>`; });
  D.tools.forEach((t) => {
    const st = M.status(t.id), [x, y] = xy(pos[t.id]);
    if (st === 'catalogued' && S.cat === 'hide') return;
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${st === 'implemented' ? 4 : 2}" fill="#F4F1FF" opacity="${st === 'implemented' ? 1 : 0.45}" data-focus="${t.id}" style="cursor:pointer"><title>${esc(t.label)}</title></circle>`;
  });
  D.needs.forEach((n) => { const [x, y] = xy(pos[n.id]), cov = M.implServing(n.id).length;
    s += `<path d="M${x},${y - 6}L${x + 6},${y}L${x},${y + 6}L${x - 6},${y}Z" fill="${cov ? '#6E8DFF' : 'none'}" stroke="#6E8DFF" data-focus="${n.id}" style="cursor:pointer"><title>${esc(n.label)}</title></path>`; });
  return `<svg class="g-fallback" viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The galaxy, drawn flat: this browser has no WebGL">${s}</svg>`;
}

function matrix() {
  const pair = {}, tot = {};
  D.edges.forEach((e) => {
    const a = clusterOf(e.s), b = clusterOf(e.t); if (!a || !b) return; const k = [a, b].sort().join('|');
    (pair[k] ||= {})[e.k] = (pair[k][e.k] || 0) + 1; if (a !== b) { tot[a] = (tot[a] || 0) + 1; tot[b] = (tot[b] || 0) + 1; }
  });
  const top = Object.keys(tot).sort((a, b) => tot[b] - tot[a]).slice(0, 12);
  const sum = (o) => Object.values(o).reduce((s, v) => s + v, 0);
  const max = Math.max(...top.flatMap((a) => top.map((b) => sum(pair[[a, b].sort().join('|')] || {}))));
  const cell = (a, b) => {
    const o = pair[[a, b].sort().join('|')] || {}, n = sum(o), g = n / max;
    const bg = n ? `color-mix(in oklab, var(--mark) ${Math.round(10 + 90 * Math.pow(g, 0.7))}%, var(--panel))` : 'var(--sunk)';
    const detail = Object.entries(o).map(([k, v]) => `${v} ${k.replace('_', ' ')}`).join(', ') || 'no cross-reference';
    return `<td tabindex="0" data-mx="${esc(`<b>${a} × ${b}</b>: ${detail}`)}" style="background:${bg};color:${g > 0.35 ? 'var(--mark-ink)' : 'var(--ink)'}" aria-label="${a} × ${b}: ${detail}">${n || ''}</td>`;
  };
  return `<p class="sub">Cluster × cluster: cross-references with one end in each, the 12 most connected clusters. Deeper violet is more.</p>
    <table class="mx"><thead><tr><th></th>${top.map((c) => `<th scope="col">${focusBtn(c, c)}</th>`).join('')}</tr></thead>
    <tbody>${top.map((a) => `<tr><th scope="row"><b>${a}</b>${focusBtn(a, esc(short(byId[a].label, 28)))}</th>${top.map((b) => cell(a, b)).join('')}</tr>`).join('')}</tbody></table>
    <p class="mx-read" aria-live="polite">Point at a cell to read its counts by kind.</p>`;
}
function timeline() {
  if (!M.mock) return `<div class="chart-empty"><div><p class="lead">No tool has moved yet.</p><p>The timeline reads the move log. On day one no tool has moved, so it starts empty.</p></div></div>`;
  const months = [...new Set(D.mock.moves.map((m) => m.month))].sort(), by = {};
  D.mock.moves.forEach((m) => ((by[m.month] ||= {})[m.tier] = (by[m.month][m.tier] || 0) + 1));
  const max = Math.max(...months.map((m) => Object.values(by[m]).reduce((s, v) => s + v, 0)));
  const W = 900, H = 340, step = W / months.length, bw = Math.min(84, step * 0.56);
  let s = '';
  [0.25, 0.5, 0.75, 1].forEach((k) => { const y = H - k * (H - 20); s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--soft)" stroke-dasharray="2 4"/><text x="${W}" y="${y - 4}" text-anchor="end" font-size="11" fill="var(--mute)">${Math.round(max * k)}</text>`; });
  months.forEach((m, i) => {
    let y = H; const x = i * step + (step - bw) / 2;
    tiersAsc.forEach((t, j) => {
      const v = by[m][t.id] || 0; if (!v) return; const h = v / max * (H - 20); y -= h;
      s += `<rect class="bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h - 2).toFixed(1)}" fill="${ramp(j / 8)}" style="animation-delay:${i * 60 + j * 20}ms"><title>${m}, ${t.id}: ${v} move${v > 1 ? 's' : ''}</title></rect>`;
    });
    s += `<text x="${(x + bw / 2).toFixed(1)}" y="${H + 18}" text-anchor="middle" font-size="11" fill="var(--mute)">${m}</text>`;
  });
  return `<p class="sub">Moves per month, stacked by tier, read from the move log. ${mockTag()}</p>
    <svg class="tl" viewBox="0 -4 ${W} ${H + 28}" style="width:100%;max-height:calc(100% - 72px);font-family:var(--mono)" role="img" aria-label="Moves per month by tier">${s}</svg>
    <div class="chart-legend">${tiersAsc.map((t, j) => `<span><i style="background:${ramp(j / 8)}"></i>${t.id}</span>`).join('')}</div>`;
}
function ranking() {
  const rows = Object.entries(D.metrics).filter(([id]) => byId[id]).sort((a, b) => b[1][0] - a[1][0]).slice(0, 40);
  const tot = rows.reduce((s, [, m]) => s + m[0], 0), top = rows[0][1][0];
  return `<table><thead><tr><th>Name</th><th>Kind</th><th>Tier</th><th>Cluster</th><th>Status</th><th class="n">Degree</th><th>Authority</th><th class="n">Betweenness</th><th class="n">Days</th></tr></thead><tbody>
    ${rows.map(([id, m], i) => { const n = byId[id]; return `<tr class="row" data-focus="${id}" tabindex="0" ${cur(id)}>
      <td><span class="ix">${pad2(i)}</span>${esc(short(n.label, 34))}${m[2] ? '<span class="ap" title="articulation point">AP</span>' : ''}</td>
      <td class="mute">${KIND_NAME[n.kind]}</td><td class="mute">${n.tier || (n.kind === 'tier' ? id : '')}</td><td class="mute">${n.cluster || ''}</td>
      <td>${n.kind === 'tool' ? M.status(id) : ''}</td><td class="n">${m[0]}</td>
      <td><span class="inbar"><i style="width:${m[0] / top * 100}%"></i></span><span class="num">${(m[0] / tot).toFixed(3)}</span></td>
      <td class="n">${m[1]}</td><td class="n mute">${M.mock ? D.mock.days[id] ?? '' : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="sub" style="margin-top:10px">Authority here is degree share; the real section uses PageRank (ticket 07). AP = articulation point.</p>`;
}
function noteView(id) {
  const n = byId[id]; if (!n) return '<p>No such note.</p>';
  const path = notePath(id), wl = (x) => `<button type="button" class="wl" data-open-note="${esc(x)}">[[${esc(byId[x]?.label || x)}]]</button>`;
  const fm = [['id', id], ['type', n.kind], ['name', n.label]];
  if (n.kind === 'tool') {
    const st = M.status(id); fm.push(['status', st], ['kind', n.toolKind], ['tier', n.tier], ['cluster', n.cluster], ['presence', n.presence]);
    if (st !== 'catalogued') fm.push(['evidence', n.repo ? 'url:https://github.com/' + n.repo : 'path:~/.claude/skills/' + id.slice(5)], ['last_move', `${st === 'retired' ? 'retire' : 'promote'} · partner · ${D.mock.days[id]} days ago`]);
  } else if (n.tier) fm.push(['tier', n.tier]);
  let gen = '';
  if (n.kind === 'tool') {
    const needs = (adj[id] || []).filter(([, e]) => e.k === 'serves').map(([b]) => b), ov = (adj[id] || []).filter(([, e]) => e.k === 'overlaps').map(([b]) => b);
    gen = `<h2>Capability</h2><p>${esc(n.summary)}</p><h2>Placement</h2><p>${wl(n.tier)} <span class="mute">›</span> ${wl(n.cluster)}</p>
      <h2>Serves</h2><p>${needs.map(wl).join(' · ') || '<span class="mute">no need</span>'}</p><h2>Overlaps</h2><p>${ov.map(wl).join(' · ') || '<span class="mute">none</span>'}</p>`;
  } else if (n.kind === 'cluster') gen = `<h2>Tier</h2><p>${wl(n.tier)}</p><h2>Members</h2><p>${D.tools.filter((t) => t.cluster === id).map((t) => wl(t.id)).join(' · ')}</p>`;
  else if (n.kind === 'tier') gen = `<h2>Clusters</h2><p>${D.clusters.filter((c) => c.tier === id).map((c) => wl(c.id)).join(' · ')}</p>`;
  else if (n.kind === 'need') gen = `<h2>Home cluster</h2><p>${wl(n.cluster)}</p><h2>Served by</h2><p>${(servesByNeed[id] || []).map(wl).join(' · ') || '<span class="mute">nothing yet</span>'}</p>`;
  return `<article class="note enter"><div class="path"><code>vault/${esc(path)}</code>
      <a class="btn" href="obsidian://open?vault=vault&file=${encodeURIComponent(path.replace(/\.md$/, ''))}">Open in Obsidian ${glyph('arrow')}</a>
      <button type="button" class="btn" data-focus="${esc(id)}">Focus</button>
      <a class="btn" href="${mapHref(id)}" target="_blank" rel="noopener">Framework map ${glyph('arrow')}</a></div>
    <h1>${esc(n.label)}</h1>
    <dl class="fm kv">${fm.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <div class="gen"><p class="gen-cap">generated block · wikilinks open the linked note here</p>${gen}</div>
    <h2>Notes</h2><p class="mute">Free text a partner wrote below the generated block would render here. None is needed.</p></article>`;
}

function renderCentre(prev) {
  const el = slot('centre');
  if (S.note) {
    el.innerHTML = panel('Note', noteView(S.note), { meta: 'rendered by the Markdown Engine',
      end: `<button type="button" class="lk cap" data-close-note>← back to ${SECTIONS.find((s) => s[0] === S.section)[1].toLowerCase()}</button>` });
    return;
  }
  const label = SECTIONS.find((s) => s[0] === S.section)[1];
  if (S.section === 'network') {
    const g = ensureGalaxy();
    const meta = `${M.all.implemented} implemented of ${fmt(D.tools.length)} tools`;
    const sameView = !!(prev && prev.section === 'network' && !prev.note && el.querySelector('.chrome'));
    if (!sameView) {
      el.innerHTML = panel('Network', '', { meta, bodyClass: 'stagebody' });
      const rb = el.querySelector('.rb');
      if (g) { rb.appendChild(galaxyHost); g.attach(galaxyHost); } else rb.innerHTML = fallbackNetwork();
      rb.insertAdjacentHTML('beforeend', '<div class="chrome"></div>');
    }
    el.querySelector('.rh .meta').textContent = meta;
    const chrome = el.querySelector('.chrome');
    chrome.innerHTML = galaxyChrome();
    if (sameView) chrome.querySelectorAll('.g-late').forEach((x) => x.classList.remove('g-late'));
    if (g) { g.setTheme(S.theme); g.update(sceneState()); } else if (sameView) el.querySelector('.g-fallback').outerHTML = fallbackNetwork();
    return;
  }
  const body = { matrix, timeline, ranking, findings: () => findingsBody(true) }[S.section]();
  const meta = { matrix: 'cluster by cluster', timeline: 'the move log', ranking: 'the 40 most connected', findings: 'every finding and target' }[S.section];
  el.innerHTML = panel(label, `<div class="enter" style="height:100%">${body}</div>`, { meta });
}

// ---------------- render ----------------
function render(prev) {
  M = model();
  document.documentElement.dataset.theme = S.theme;
  ['strip', 'tabs', 'focus', 'findings', 'usage', 'skills', 'brain', 'tiers'].forEach((r) => {
    const html = R[r]();
    const el = slot(r);
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
  });
  renderCentre(prev);
  renderBar();
}
function renderBar() {
  const b = (on, set, l) => `<button type="button" aria-pressed="${on}" data-set="${set}">${l}</button>`;
  document.getElementById('proto').innerHTML = `<span class="lbl">Prototype</span>
    <div class="seg">${b(S.state === 'mock', 'state=mock', 'Mock later')}${b(S.state === 'day1', 'state=day1', 'Day one')}</div>
    <div class="seg">${b(S.theme === 'light', 'theme=light', 'Light')}${b(S.theme === 'dark', 'theme=dark', 'Dark')}</div>`;
}

// ---------------- input ----------------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-focus],[data-open-note],[data-section],[data-close-note],[data-set],[data-reset]'); if (!el) return;
  const d = el.dataset;
  if (d.set) { const [k, v] = d.set.split('='); setS({ [k]: v }); }
  else if (d.reset !== undefined) { setS({ focus: '' }); galaxy?.reset(); }
  else if (d.openNote) setS({ note: d.openNote, focus: d.openNote });
  else if (d.closeNote !== undefined) setS({ note: '' });
  else if (d.section) setS({ section: d.section, note: '' });
  else if (d.focus !== undefined) setS({ focus: d.focus });
});
document.addEventListener('keydown', (ev) => {
  if (ev.target.closest('input,textarea,[contenteditable]') || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const row = ev.target.closest('tr.row[data-focus]');
  if (row && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); setS({ focus: row.dataset.focus }); return; }
  const tab = ev.target.closest('[role=tab]');
  if (tab && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    const i = SECTIONS.findIndex(([k]) => k === tab.dataset.section), j = (i + (ev.key === 'ArrowRight' ? 1 : -1) + SECTIONS.length) % SECTIONS.length;
    setS({ section: SECTIONS[j][0], note: '' }); document.getElementById('tab-' + SECTIONS[j][0])?.focus(); return;
  }
  if (/^[1-5]$/.test(ev.key)) { setS({ section: SECTIONS[+ev.key - 1][0], note: '' }); return; }
  if (ev.key === 'Escape') { setS(S.note ? { note: '' } : { focus: '' }); return; }
  if ((ev.key === 'r' || ev.key === 'R') && galaxy && S.section === 'network' && !S.note) { setS({ focus: '' }); galaxy.reset(); }
});
const readCell = (ev) => {
  const td = ev.target.closest && ev.target.closest('td[data-mx]'); if (!td) return;
  const read = document.querySelector('.mx-read'); if (read) read.innerHTML = td.dataset.mx;
};
document.addEventListener('pointerover', readCell);
document.addEventListener('focusin', readCell);
render(null);
