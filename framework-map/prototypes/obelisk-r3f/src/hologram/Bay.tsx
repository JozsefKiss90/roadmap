/**
 * Bay: the part of the page the obelisk projects into. It shows one hologram at a time: the search,
 * the lens, the filters or the outline, as the slot that is on asks, or the selected tool, which the
 * cap projects. Each is a flat panel of the page drawn as light: thin lines, no fill, no shadow.
 * What they change is the same view the stack reads, so a lens or a filter fades the cubes at once.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import data from 'virtual:obelisk-data';
import { STEP_NAMES } from '../../../../src/display';
import { createSearch } from '../../../../src/search';
import { isFiltered } from '../../../../src/state';
import type { FilterName } from '../../../../src/state';
import { placeOf } from '../Hud';
import { EMITTER_NAMES } from '../obelisk/Obelisk';
import type { Emitter } from '../obelisk/Obelisk';
import { clearFilters, emphasisedCount, goCluster, goStack, goTier, setView, toggleFilter, useView } from '../store';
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

/** A row of a hologram that goes somewhere or chooses something. */
function Row({ current = false, pressed, onClick, lead, children, count }: { current?: boolean; pressed?: boolean; onClick: () => void; lead?: ReactNode; children: ReactNode; count?: number }) {
  return (
    <button type="button" className="row" aria-current={current ? 'true' : undefined} aria-pressed={pressed} onClick={onClick}>
      {lead !== undefined && <span className="row-lead">{lead}</span>}
      <span className="row-name">{children}</span>
      {count !== undefined && <Count>{count}</Count>}
    </button>
  );
}

function SearchPanel() {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  const found = useMemo(() => (query.trim().length < 2 ? null : search(query.trim())), [query]);
  const none = found && found.tools.length + found.clusters.length + found.needs.length === 0;
  return (
    <>
      <label className="field">
        <span className="tag">Find a tool, a cluster or a need</span>
        <input ref={input} type="search" value={query} placeholder="Name or capability" autoComplete="off" spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {!found && <p className="quiet">Two letters or more. The first letters of a word find it.</p>}
      {none && <p className="quiet">Nothing found for “{query.trim()}”.</p>}
      {found && found.tools.length > 0 && (
        <section className="group">
          <h3 className="tag">
            Tools <Count>{found.tools.length}</Count>
          </h3>
          {found.tools.slice(0, 14).map((id) => (
            <Row key={id} onClick={() => goCluster(clusterOfTool.get(id)!, id)} lead={<span className={`square square-${data.tools[id]!.step}`} aria-hidden="true" />}>
              {data.tools[id]!.label}
              <small>{placeOf(id)}</small>
            </Row>
          ))}
        </section>
      )}
      {found && found.clusters.length > 0 && (
        <section className="group">
          <h3 className="tag">
            Clusters <Count>{found.clusters.length}</Count>
          </h3>
          {found.clusters.slice(0, 8).map((id) => (
            <Row key={id} onClick={() => goCluster(id)} lead={id} count={data.clusters[id]!.tools}>
              {data.clusters[id]!.label}
            </Row>
          ))}
        </section>
      )}
      {found && found.needs.length > 0 && (
        <section className="group">
          <h3 className="tag">
            Needs <Count>{found.needs.length}</Count>
          </h3>
          {found.needs.slice(0, 8).map((id) => {
            const need = allNeeds.find((each) => each.id === id)!;
            return (
              <Row key={id} onClick={() => setView({ lens: { type: 'need', value: id }, holo: 'lens' })} count={need.tools}>
                {need.label}
              </Row>
            );
          })}
        </section>
      )}
    </>
  );
}

const LENSES: { type: Lens['type'] | 'none'; name: string }[] = [
  { type: 'none', name: 'None' },
  { type: 'role', name: 'Role' },
  { type: 'need', name: 'Need' },
  { type: 'phase', name: 'Phase' },
];
const roles = data.filters.find((filter) => filter.name === 'used')!.values;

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
            <Row key={phase.id} pressed={view.lens?.value === phase.id} onClick={() => show('phase', phase.id)} count={phase.tools}>
              {phase.id}
            </Row>
          ))}
        </section>
      )}
      {on === 'need' &&
        data.needs.map((phase) => (
          <section key={phase.phase} className="group">
            <h3 className="tag">{phase.phase}</h3>
            {phase.needs.map((need) => (
              <Row key={need.id} pressed={view.lens?.value === need.id} onClick={() => show('need', need.id)} count={need.tools}>
                {need.label}
              </Row>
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
  return (
    <>
      <div className="line">
        <p className="quiet">Within a filter, any chosen value passes. Across filters, each must pass.</p>
        <button type="button" className="text-button" disabled={!isFiltered(view.filters)} onClick={clearFilters}>
          Clear
        </button>
      </div>
      {data.filters.map((filter) => (
        <fieldset key={filter.name} className="group chips">
          <legend className="tag">{FILTER_TITLES[filter.name]}</legend>
          {filter.values.map((each) => (
            <button key={each.value} type="button" className="chip" aria-pressed={view.filters[filter.name].includes(each.value)} onClick={() => toggleFilter(filter.name, each.value)}>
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
  return (
    <div className="tree">
      <Row current={view.distance === 'stack'} onClick={goStack} count={TOOLS}>
        Stack
      </Row>
      {data.tiers.map((tier) => (
        <div key={tier.id} className="branch">
          <Row current={view.distance === 'tier' && view.tier === tier.id} onClick={() => goTier(tier.id)} lead={tier.id} count={tier.tools}>
            {tier.label}
          </Row>
          {view.tier === tier.id && (
            <div className="twigs">
              {Object.entries(data.clusters)
                .filter(([, cluster]) => cluster.tier === tier.id)
                .map(([id, cluster]) => (
                  <div key={id}>
                    <Row current={view.cluster === id && !view.selected} onClick={() => goCluster(id)} lead={id} count={cluster.tools}>
                      {cluster.label}
                    </Row>
                    {view.cluster === id && (
                      <div className="twigs">
                        {data.flat.marks
                          .filter((mark) => mark.cluster === id)
                          .map((mark) => (
                            <Row key={mark.tool} current={view.selected === mark.tool} onClick={() => goCluster(id, mark.tool)} lead={<span className={`square square-${data.tools[mark.tool]!.step}`} aria-hidden="true" />}>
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

function ToolPanel({ id }: { id: string }) {
  const view = useView();
  const tool = data.tools[id]!;
  const cluster = view.cluster ? data.clusters[view.cluster] : undefined;
  return (
    <>
      <p className="tag">{placeOf(id)}</p>
      <h3 className="tool-name">{tool.label}</h3>
      <p className="tool-step">
        <span className={`square square-${tool.step}`} aria-hidden="true" />
        {STEP_NAMES[tool.step]} · {tool.decisionClass}
      </p>
      <p className="tool-text">{tool.capability}</p>
      <dl className="card-facts">
        <div>
          <dt>Kind</dt>
          <dd>{tool.kind}</dd>
        </div>
        {cluster && (
          <div>
            <dt>Cluster</dt>
            <dd>
              {view.cluster} {cluster.label}
            </dd>
          </div>
        )}
        <div>
          <dt>Used by</dt>
          <dd>{tool.facets.used.map((code) => roles.find((role) => role.value === code)?.label ?? code).join(', ') || 'No role'}</dd>
        </div>
      </dl>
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

/** Where the hologram stands in the bay, from the top of the page: the light is drawn to its edge. */
export interface PanelBox {
  top: number;
  bottom: number;
}

export function Bay({ emitter, onPanel }: { emitter: Emitter | null; onPanel: (box: PanelBox | null) => void }) {
  const view = useView();
  const panel = useRef<HTMLDivElement>(null);
  // The hologram is as tall as what it shows, so its box is measured again whenever that changes.
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return onPanel(null);
    const tell = (): void => onPanel({ top: element.offsetTop, bottom: element.offsetTop + element.offsetHeight });
    tell();
    const watch = new ResizeObserver(tell);
    watch.observe(element);
    return () => watch.disconnect();
  }, [emitter, onPanel]);
  const close = (): void => (emitter === 'tool' ? setView({ selected: null }) : setView({ holo: null }));
  return (
    <section className="bay" aria-label="Holograms">
      {emitter ? (
        // The key makes the panel anew when another emitter comes on, so its light draws in again.
        <div key={emitter} ref={panel} className="holo" data-emitter={emitter}>
          <header className="holo-head">
            <h2 className="holo-name">{EMITTER_NAMES[emitter]}</h2>
            <button type="button" className="holo-close" aria-label={emitter === 'tool' ? 'Close the tool' : `Turn the ${EMITTER_NAMES[emitter].toLowerCase()} hologram off`} onClick={close}>
              ×
            </button>
          </header>
          <div className="holo-body">
            {emitter === 'search' && <SearchPanel />}
            {emitter === 'lens' && <LensPanel />}
            {emitter === 'filters' && <FiltersPanel />}
            {emitter === 'outline' && <OutlinePanel />}
            {emitter === 'tool' && view.selected && <ToolPanel id={view.selected} />}
          </div>
          <Reach />
        </div>
      ) : (
        <div className="holo-off">
          <p className="tag">No hologram</p>
          <p className="quiet">Choose a slot on the obelisk: search, lens, filters or outline.</p>
          <Reach />
        </div>
      )}
    </section>
  );
}
