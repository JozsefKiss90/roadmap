/**
 * Bay: the part of the page the obelisk projects into. It shows one hologram at a time: the search,
 * the lens, the filters or the outline, as the slot that is on asks, or what is selected (a tool, a
 * cluster or a need), which the cap projects. What a hologram tells of a tool, a cluster or a need
 * is what the production map's detail card tells of it. Each is text laid over the stack on a dim
 * ground of its own, so it can be read over the plates; only what can be pressed has a border.
 * What they change is the same view the stack reads, so a lens or a filter fades the cubes at once.
 */
import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import data from 'virtual:obelisk-data';
import { COMMITTED_ONLY, decisionStep, STEP_NAMES } from '../../../../src/display';
import type { KindIcon } from '../../../../src/display';
import { kindIconNode } from '../../../../src/icons';
import { createSearch } from '../../../../src/search';
import { isFiltered, NO_FILTERS } from '../../../../src/state';
import type { FilterName } from '../../../../src/state';
import { placeOf } from '../Hud';
import { EMITTER_NAMES } from '../obelisk/Obelisk';
import type { Emitter } from '../obelisk/Obelisk';
import { tierMark } from '../stage';
import { clearFilters, emphasised, emphasisedCount, goCluster, goStack, goTier, select, setView, showNeed, toggleFilter, useView } from '../store';
import type { Lens } from '../store';

const number = new Intl.NumberFormat('en-GB');
const TOOLS = Object.keys(data.tools).length;
const allNeeds = [...new Map(data.needs.flatMap((phase) => phase.needs).map((need) => [need.id, need])).values()];
const clusterOfTool = new Map(data.flat.marks.map((mark) => [mark.tool, mark.cluster]));

const search = createSearch({
  tools: Object.entries(data.tools).map(([id, tool]) => ({ id, label: tool.label, capability: tool.capability })),
  clusters: Object.entries(data.clusters).map(([id, cluster]) => ({ id, label: cluster.label })),
  needs: allNeeds,
});

function Count({ children }: { children: number }) {
  return <span className="count">{number.format(children)}</span>;
}

/** What the obelisk projects: one of its four slots, or what is selected. */
export type Projected = Emitter | 'cluster' | 'need';
const PROJECTED_NAMES: Record<Projected, string> = { ...EMITTER_NAMES, cluster: 'Cluster', need: 'Need' };

/** A row of a hologram that goes somewhere or chooses something. `faded` is for a row the lens and the filters leave nothing of. */
function Row({ current = false, pressed, faded = false, onClick, lead, children, count, end }: { current?: boolean; pressed?: boolean; faded?: boolean; onClick: () => void; lead?: ReactNode; children: ReactNode; count?: number; end?: ReactNode }) {
  return (
    <button type="button" className="row" aria-current={current ? 'true' : undefined} aria-pressed={pressed} data-faded={faded || undefined} onClick={onClick}>
      {lead !== undefined && <span className="row-lead">{lead}</span>}
      <span className="row-name">{children}</span>
      {end !== undefined && end !== null && <span className="row-end">{end}</span>}
      {count !== undefined && <Count>{count}</Count>}
    </button>
  );
}

/** The icon of a kind family: Lucide's own drawing, as the production map's detail card shows it. */
function KindMark({ icon }: { icon: KindIcon }) {
  return (
    <svg className="kind-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kindIconNode(icon).map(([tag, attrs], at) => createElement(tag, { key: at, ...attrs }))}
    </svg>
  );
}

const Square = ({ step }: { step: string }) => <span className={`square square-${step}`} aria-hidden="true" />;

/** A headed part of a hologram. With nothing in it, it is left out. */
function Part({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  const present = (Array.isArray(children) ? children : [children]).flat().some((child) => child !== null && child !== undefined && child !== false && child !== '');
  if (!present) return null;
  return (
    <section className="group part">
      <h3 className="tag">{heading}</h3>
      {children}
    </section>
  );
}

/** Labelled fields. A field with no value is left out, with its label. */
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  const present = rows.filter(([, value]) => value !== null && value !== undefined && value !== false && value !== '');
  return (
    <dl className="card-facts">
      {present.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Rows that select a tool each. */
function ToolRows({ tools }: { tools: string[] }) {
  return (
    <>
      {tools.map((id) => (
        <Row key={id} onClick={() => select(id)} lead={<Square step={data.tools[id]!.step} />}>
          {data.tools[id]!.label}
        </Row>
      ))}
    </>
  );
}

/** The attributes a cluster and a tool share. */
const attributes = (of: { usedBy: string[]; operatedBy: string[]; hosting: string | null; stream: string | null; gate: string | null }): [string, ReactNode][] => [
  ['Used by', of.usedBy.join(', ')],
  ['Operated by', of.operatedBy.join(', ')],
  ['Hosting', of.hosting],
  ['Value stream', of.stream],
  ['Gate', of.gate],
];

const tierLine = (id: string): string => `${tierMark(id)} · ${data.tiers.find((tier) => tier.id === id)?.label ?? id}`;
/** The most results a group of the search lists. Its heading gives the number found. */
const MOST_FOUND = { tools: 20, clusters: 8, needs: 8 };
const foundCount = (most: number, found: number): string => (most < found ? `${most} of ${number.format(found)}` : number.format(found));

function SearchPanel() {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  const found = useMemo(() => (query.trim().length < 2 ? null : search(query.trim())), [query]);
  const none = found && found.tools.length + found.clusters.length + found.needs.length === 0;
  const results = useRef<HTMLDivElement>(null);
  // The arrow keys go through the results, and Enter in the field chooses the best match.
  const onKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const rows = [...(results.current?.querySelectorAll<HTMLButtonElement>('.row') ?? [])];
    if (rows.length === 0) return;
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') rows[Math.min(rows.length - 1, at + 1)]!.focus();
    else if (event.key === 'ArrowUp') (at <= 0 ? input.current : rows[at - 1])?.focus();
    else if (event.key === 'Enter' && event.target === input.current && !event.nativeEvent.isComposing) rows[0]!.click();
    else return;
    event.preventDefault();
  };
  return (
    <div className="found" ref={results} onKeyDown={onKey}>
      <label className="field">
        <span className="tag">Find a tool, a cluster or a need</span>
        <input ref={input} type="search" value={query} placeholder="Name or capability" autoComplete="off" spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {!found && <p className="quiet">Two letters or more. The first letters of a word find it.</p>}
      {none && <p className="quiet">Nothing found for “{query.trim()}”.</p>}
      {found && found.tools.length > 0 && (
        <section className="group">
          <h3 className="tag">
            Tools <span className="count">{foundCount(MOST_FOUND.tools, found.tools.length)}</span>
          </h3>
          {found.tools.slice(0, MOST_FOUND.tools).map((id) => (
            <Row key={id} onClick={() => goCluster(clusterOfTool.get(id)!, id)} lead={<Square step={data.tools[id]!.step} />}>
              {data.tools[id]!.label}
              <small>{placeOf(id)}</small>
              <span className="row-line">{data.tools[id]!.capability}</span>
            </Row>
          ))}
        </section>
      )}
      {found && found.clusters.length > 0 && (
        <section className="group">
          <h3 className="tag">
            Clusters <span className="count">{foundCount(MOST_FOUND.clusters, found.clusters.length)}</span>
          </h3>
          {found.clusters.slice(0, MOST_FOUND.clusters).map((id) => (
            <Row key={id} onClick={() => goCluster(id)} lead={id} count={data.clusters[id]!.tools}>
              {data.clusters[id]!.label}
              <span className="row-line">{tierLine(data.clusters[id]!.tier)}</span>
            </Row>
          ))}
        </section>
      )}
      {found && found.needs.length > 0 && (
        <section className="group">
          <h3 className="tag">
            Needs <span className="count">{foundCount(MOST_FOUND.needs, found.needs.length)}</span>
          </h3>
          {found.needs.slice(0, MOST_FOUND.needs).map((id) => {
            const need = allNeeds.find((each) => each.id === id)!;
            const info = data.needInfo[id]!;
            return (
              <Row key={id} onClick={() => showNeed(id)} lead={id} count={need.tools}>
                {need.label}
                <span className="row-line">{[info.domain, info.phase].filter(Boolean).join(' · ')}</span>
              </Row>
            );
          })}
        </section>
      )}
    </div>
  );
}

const LENSES: { type: Lens['type'] | 'none'; name: string }[] = [
  { type: 'none', name: 'None' },
  { type: 'role', name: 'Role' },
  { type: 'need', name: 'Need' },
  { type: 'phase', name: 'Phase' },
];
const roles = data.filters.find((filter) => filter.name === 'used')!.values;
/** The needs listed under more than one phase: each of their rows ends with the phases the need spans, so a row met twice is read as one need. */
const spanning = new Set(allNeeds.filter((need) => data.needs.filter((phase) => phase.needs.some((each) => each.id === need.id)).length > 1).map((need) => need.id));
const counted = (count: number, one: string, many: string): string => `${number.format(count)} ${count === 1 ? one : many}`;

/** A need's row in the lens: its code, its name, the phases it spans where it is listed twice, and its tools. */
function NeedRow({ need, chosen }: { need: { id: string; label: string; tools: number }; chosen: boolean }) {
  return (
    <Row pressed={chosen} onClick={() => setView({ lens: { type: 'need', value: need.id } })} lead={need.id} end={spanning.has(need.id) ? data.needInfo[need.id]!.phase : undefined} count={need.tools}>
      {need.label}
    </Row>
  );
}

function LensPanel() {
  const view = useView();
  const on = view.lens?.type ?? 'none';
  const choose = (type: Lens['type'] | 'none'): void => {
    if (type === 'none') setView({ lens: null });
    else if (type === 'role') setView({ lens: { type, value: roles[0]!.value } });
    else if (type === 'phase') setView({ lens: { type, value: data.phases[0]!.id } });
    else setView({ lens: { type, value: null } });
  };
  const show = (type: Lens['type'], value: string): void => setView({ lens: { type, value } });
  return (
    <>
      <div className="segments" role="radiogroup" aria-label="Lens">
        {LENSES.map(({ type, name }) => (
          <button key={type} type="button" role="radio" aria-checked={on === type} className="segment" onClick={() => choose(type)}>
            {name}
          </button>
        ))}
      </div>
      {on === 'none' && <p className="quiet">No lens. Every tool is in reach.</p>}
      {on === 'role' && (
        <section className="group">
          <h3 className="tag">The tools a role uses</h3>
          {roles.map((role) => (
            <Row key={role.value} pressed={view.lens?.value === role.value} onClick={() => show('role', role.value)} lead={role.value} count={role.tools}>
              {role.label}
            </Row>
          ))}
        </section>
      )}
      {on === 'phase' && (
        <section className="group">
          <h3 className="tag">The tools a phase schedules</h3>
          {data.phases.map((phase) => (
            <Row key={phase.id} pressed={view.lens?.value === phase.id} onClick={() => show('phase', phase.id)} end={counted(phase.needs, 'need', 'needs')} count={phase.tools}>
              {phase.id}
            </Row>
          ))}
        </section>
      )}
      {on === 'phase' && view.lens?.value && (
        <section className="group">
          <h3 className="tag">Trace a need of {view.lens.value}</h3>
          {(data.needs.find((phase) => phase.phase === view.lens!.value)?.needs ?? []).map((need) => (
            <NeedRow key={need.id} need={need} chosen={false} />
          ))}
          {!data.needs.some((phase) => phase.phase === view.lens!.value) && <p className="quiet">No need is scheduled in this phase.</p>}
        </section>
      )}
      {on === 'need' && !view.lens?.value && <p className="quiet">Choose a need to trace.</p>}
      {on === 'need' && view.lens?.value && Object.hasOwn(data.needInfo, view.lens.value) && (
        <p className="tool-step">
          <span className="tag">Tracing</span>
          <button type="button" className="inline" onClick={() => showNeed(view.lens!.value!)}>
            {view.lens.value} · {data.needInfo[view.lens.value]!.label}
          </button>
        </p>
      )}
      {on === 'need' &&
        data.needs.map((phase) => (
          <section key={phase.phase} className="group">
            <h3 className="tag">
              {phase.phase} <Count>{phase.needs.length}</Count>
            </h3>
            {phase.needs.map((need) => (
              <NeedRow key={need.id} need={need} chosen={view.lens?.value === need.id} />
            ))}
          </section>
        ))}
    </>
  );
}

const FILTER_TITLES: Record<FilterName, string> = {
  decision: 'Decision class',
  kind: 'Kind',
  used: 'Used by',
  operated: 'Operated by',
  hosting: 'Hosting',
  stream: 'Value stream',
  gate: 'Gate',
};

function FiltersPanel() {
  const view = useView();
  // "Committed only" chooses decision classes of its own: they are not the legend's Committed step.
  const committedOnly = view.filters.decision.length === COMMITTED_ONLY.length && COMMITTED_ONLY.every((each) => view.filters.decision.includes(each));
  return (
    <>
      <div className="line">
        <p className="quiet">Within a filter, any chosen value passes. Across filters, each must pass.</p>
        <button type="button" className="text-button" disabled={!isFiltered(view.filters)} onClick={clearFilters}>
          Clear
        </button>
      </div>
      <button
        type="button"
        className="chip chip-alone"
        aria-pressed={committedOnly}
        title={`Chooses the decision classes ${COMMITTED_ONLY.join(', ')}`}
        onClick={() => setView({ filters: { ...view.filters, decision: committedOnly ? [] : [...COMMITTED_ONLY] } })}
      >
        Committed only
      </button>
      {data.filters.map((filter) => (
        <fieldset key={filter.name} className="group chips">
          <legend className="tag">
            {FILTER_TITLES[filter.name]}
            {view.filters[filter.name].length > 0 && <> · {view.filters[filter.name].length} chosen</>}
          </legend>
          {filter.values.map((each) => (
            <button key={each.value} type="button" className="chip" aria-pressed={view.filters[filter.name].includes(each.value)} onClick={() => toggleFilter(filter.name, each.value)}>
              {filter.name === 'decision' && <Square step={decisionStep(each.value)} />}
              {each.label} <Count>{each.tools}</Count>
            </button>
          ))}
        </fieldset>
      ))}
    </>
  );
}

function OutlinePanel() {
  const view = useView();
  // A tool the lens or the filters leave out is dimmed, and so is a cluster or a tier with no tool left in.
  // While a lens is on, the count of a tier or a cluster is of its tools in reach.
  const { full, tiersIn, clustersIn, tierReach, clusterReach } = useMemo(() => {
    const shown = { only: view.only, lens: view.lens, filters: view.filters };
    const underLens = { only: [], lens: view.lens, filters: NO_FILTERS };
    const full = new Set<string>();
    const tiersIn = new Set<string>();
    const clustersIn = new Set<string>();
    const tierReach = new Map<string, number>();
    const clusterReach = new Map<string, number>();
    for (const mark of data.flat.marks) {
      if (emphasised(shown, mark.tool)) {
        full.add(mark.tool);
        tiersIn.add(mark.tier);
        clustersIn.add(mark.cluster);
      }
      if (emphasised(underLens, mark.tool)) {
        tierReach.set(mark.tier, (tierReach.get(mark.tier) ?? 0) + 1);
        clusterReach.set(mark.cluster, (clusterReach.get(mark.cluster) ?? 0) + 1);
      }
    }
    return { full, tiersIn, clustersIn, tierReach, clusterReach };
  }, [view.only, view.lens, view.filters]);
  return (
    <div className="tree">
      <Row current={view.distance === 'stack'} onClick={goStack} count={TOOLS}>
        Stack
      </Row>
      {data.tiers.map((tier) => (
        <div key={tier.id} className="branch">
          <Row current={view.distance === 'tier' && view.tier === tier.id} faded={!tiersIn.has(tier.id)} onClick={() => goTier(tier.id)} lead={<span className="tier-mark">{tierMark(tier.id)}</span>} count={tierReach.get(tier.id) ?? 0}>
            {tier.label}
          </Row>
          {view.tier === tier.id && (
            <div className="twigs">
              {Object.entries(data.clusters)
                .filter(([, cluster]) => cluster.tier === tier.id)
                .map(([id, cluster]) => (
                  <div key={id}>
                    <Row current={view.cluster === id && !view.selected} faded={!clustersIn.has(id)} onClick={() => goCluster(id, null, true)} lead={id} count={clusterReach.get(id) ?? 0}>
                      {cluster.label}
                    </Row>
                    {view.cluster === id && (
                      <div className="twigs">
                        {data.flat.marks
                          .filter((mark) => mark.cluster === id)
                          .map((mark) => (
                            <Row key={mark.tool} current={view.selected === mark.tool} faded={!full.has(mark.tool)} onClick={() => goCluster(id, mark.tool)} lead={<Square step={data.tools[mark.tool]!.step} />}>
                              {data.tools[mark.tool]!.label}
                            </Row>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** The decision source of a tool whose decision is a recommendation, not yet the Architect's. */
const PROPOSED_HERE = 'Proposed here';

function ToolPanel({ id }: { id: string }) {
  const view = useView();
  const tool = data.tools[id]!;
  const cluster = data.clusters[tool.cluster]!;
  const proposed = tool.decisionSource === PROPOSED_HERE;
  // While a need is traced, the way back from a tool to the need: one click.
  const traced = view.lens?.type === 'need' && view.lens.value && Object.hasOwn(data.needInfo, view.lens.value) ? view.lens.value : null;
  return (
    <>
      <p className="tag eyebrow">
        <KindMark icon={tool.icon} />
        {tool.kind}
        <span>{placeOf(id)}</span>
      </p>
      <h3 className="tool-name">{tool.label}</h3>
      {traced && (
        <p className="tool-step">
          <span className="tag">Tracing</span>
          <button type="button" className="inline" onClick={() => showNeed(traced)}>
            {traced} · {data.needInfo[traced]!.label}
          </button>
        </p>
      )}
      <p className="tool-text">{tool.capability}</p>
      <Part heading="Decision">
        <p className="tool-step">
          <Square step={tool.step} />
          {tool.decisionClass}
          <span className="tag">{STEP_NAMES[tool.step]}</span>
        </p>
        <p className="tool-step">
          <span className="pill">{proposed ? PROPOSED_HERE : 'Architect’s decision'}</span>
          <span className="quiet">{proposed ? `Recommended as ${tool.decisionClass}. The Architect has not decided it.` : `From the ${tool.decisionSource}.`}</span>
        </p>
      </Part>
      <Part heading="Place and use">
        <Facts
          rows={[
            [
              'Cluster',
              <button type="button" className="inline" onClick={() => select(tool.cluster)}>
                {tool.cluster} · {cluster.label}
              </button>,
            ],
            ['Tier', tierLine(tool.tier)],
            ...attributes(tool),
          ]}
        />
      </Part>
      {tool.needs.length > 0 && (
        <Part heading="Needs served">
          {tool.needs.map((need) => (
            <Row key={need} onClick={() => select(need)} lead={need} end={tool.bestFitFor.includes(need) ? 'Best fit' : undefined}>
              {data.needInfo[need]!.label}
            </Row>
          ))}
        </Part>
      )}
      {tool.implements.length > 0 && (
        <Part heading="Implements">
          {tool.implements.map((each) => (
            <Row key={each} onClick={() => select(each)} lead={each}>
              {data.clusters[each]!.label}
            </Row>
          ))}
        </Part>
      )}
      {tool.overlap && (
        <Part heading="Overlaps with">
          <p className="quiet">
            Overlap group <span className="tag">{tool.overlap.group}</span>
          </p>
          <ToolRows tools={tool.overlap.members} />
        </Part>
      )}
      <Part heading="Evidence">
        <Facts
          rows={[
            [
              'Repository',
              tool.url && (
                <a className="inline" href={tool.url} target="_blank" rel="noopener noreferrer">
                  {tool.repo ?? tool.url} ↗<span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              ),
            ],
            ['Stars', tool.stars === null ? null : number.format(tool.stars)],
            ['Last commit', tool.lastCommit],
            ['Licence', tool.licence],
            ['Verification', tool.verification],
            ['Note', tool.note],
          ]}
        />
      </Part>
    </>
  );
}

function ClusterPanel({ id }: { id: string }) {
  const cluster = data.clusters[id]!;
  return (
    <>
      <p className="tag">Cluster {id}</p>
      <h3 className="tool-name">{cluster.label}</h3>
      <Facts rows={[['Tier', tierLine(cluster.tier)], ...attributes(cluster)]} />
      {cluster.implementedBy.length > 0 && (
        <Part heading="Implemented by">
          <ToolRows tools={cluster.implementedBy} />
        </Part>
      )}
      {cluster.order.length > 0 && (
        <Part
          heading={
            <>
              Tools <Count>{cluster.order.length}</Count>
            </>
          }
        >
          <ToolRows tools={cluster.order} />
        </Part>
      )}
    </>
  );
}

function NeedPanel({ id }: { id: string }) {
  const need = data.needInfo[id]!;
  return (
    <>
      <p className="tag">
        Need {id}
        {need.domain && ` · ${need.domain}`}
      </p>
      <h3 className="tool-name">{need.label}</h3>
      <Facts
        rows={[
          ['Verdict', need.verdict],
          ['Phase', need.phase],
          ['Lead role', need.leadRole],
        ]}
      />
      {need.approach && (
        <Part heading="Approach">
          <p className="tool-text">{need.approach}</p>
        </Part>
      )}
      {need.gap && (
        <Part heading="Gap">
          <p className="tool-text">{need.gap}</p>
        </Part>
      )}
      {need.bestFits.length > 0 && (
        <Part heading="Best-fit tools">
          <ToolRows tools={need.bestFits} />
        </Part>
      )}
      {need.others.length > 0 && (
        <Part heading="Other tools that serve it">
          <ToolRows tools={need.others} />
        </Part>
      )}
    </>
  );
}

/** What is narrowed, said in one line at the foot of the bay. */
function Reach() {
  const view = useView();
  const narrowed = view.only.length > 0 || isFiltered(view.filters) || (view.lens !== null && view.lens.value !== null);
  return (
    <p className="reach tag" role="status">
      {narrowed ? (
        <>
          At full strength <Count>{emphasisedCount(view)}</Count> of {number.format(TOOLS)} tools
        </>
      ) : (
        <>
          <Count>{TOOLS}</Count> tools · <Count>{Object.keys(data.clusters).length}</Count> clusters · <Count>{data.tiers.length}</Count> tiers
        </>
      )}
    </p>
  );
}

export function Bay({ emitter }: { emitter: Projected | null }) {
  const view = useView();
  const selection = emitter === 'tool' || emitter === 'cluster' || emitter === 'need';
  const close = (): void => (emitter === 'tool' ? setView({ selected: null }) : selection ? setView({ about: null }) : setView({ holo: null }));
  if (!emitter) return null;
  return (
    <section className="bay" aria-label="Holograms">
      <div key={emitter} className="holo" data-emitter={emitter}>
        <header className="holo-head">
          <h2 className="holo-name">{PROJECTED_NAMES[emitter]}</h2>
          <button type="button" className="holo-close" aria-label={selection ? `Close the ${emitter}` : `Turn the ${PROJECTED_NAMES[emitter].toLowerCase()} hologram off`} onClick={close}>
            ×
          </button>
        </header>
        <div className="holo-body">
          {emitter === 'search' && <SearchPanel />}
          {emitter === 'lens' && <LensPanel />}
          {emitter === 'filters' && <FiltersPanel />}
          {emitter === 'outline' && <OutlinePanel />}
          {emitter === 'tool' && view.selected && <ToolPanel key={view.selected} id={view.selected} />}
          {emitter === 'cluster' && view.about && <ClusterPanel key={view.about.id} id={view.about.id} />}
          {emitter === 'need' && view.about && <NeedPanel key={view.about.id} id={view.about.id} />}
        </div>
        <Reach />
      </div>
    </section>
  );
}
