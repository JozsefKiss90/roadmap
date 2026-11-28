/**
 * Hud: the panels round the canvas. They are flat and quiet, as DESIGN.md asks: no light, no glow, no
 * gradient. The prototype's scope is the plates, the cells and the marks, so the rail holds only the
 * title and what the stack counts; the production rail's search, lenses,
 * filters and outline are not rebuilt here.
 */
import data from 'virtual:obelisk-data';
import { DECISION_STEPS, fadedName, STEP_NAMES } from '../../../src/display';
import type { DecisionStep } from '../../../src/display';
import type { PageLayout, WindowSize } from '../../../src/page-layout';
import { isFiltered } from '../../../src/state';
import { constants, tierMark } from './stage';
import { goStack, goTier, setView, toggleOnly, useHover, useView } from './store';
import { askedWindow, tileCorner } from './tiles';

const counts = { tools: Object.keys(data.tools).length, clusters: Object.keys(data.clusters).length, tiers: data.tiers.length };
const number = new Intl.NumberFormat('en-GB');

function Rail({ layout }: { layout: PageLayout }) {
  if (layout !== 'full') return <aside className="rail rail-icons" aria-label="Agentic OS tool framework" />;
  return (
    <aside className="rail" aria-label="Agentic OS tool framework">
      <h1 className="title">Agentic OS tool framework</h1>
      <p className="tag">Obsidian Obelisk · R3F prototype</p>
      <dl className="facts">
        <div>
          <dt>Tiers</dt>
          <dd>{number.format(counts.tiers)}</dd>
        </div>
        <div>
          <dt>Clusters</dt>
          <dd>{number.format(counts.clusters)}</dd>
        </div>
        <div>
          <dt>Tools</dt>
          <dd>{number.format(counts.tools)}</dd>
        </div>
      </dl>
      <p className="stamp tag">
        Data {data.generated}
        <br />
        Build {__BUILD_ID__}
      </p>
    </aside>
  );
}

/** `away` leaves the crumbs out while the whole stack is shown: there they lead nowhere. */
/** The bar of the page with the obelisk: it holds the breadcrumb alone, so it is there only while the breadcrumb is. */
function CrumbBar() {
  const view = useView();
  if (view.distance === 'stack') return null;
  return (
    <header className="bar">
      <Breadcrumb />
    </header>
  );
}

function Breadcrumb({ away = false }: { away?: boolean }) {
  const view = useView();
  const tier = view.tier ? data.tiers.find((each) => each.id === view.tier) : undefined;
  const cluster = view.cluster ? data.clusters[view.cluster] : undefined;
  if (away && view.distance === 'stack') return null;
  return (
    <nav className="crumbs" aria-label="Where the map is">
      <button type="button" className="crumb" aria-current={view.distance === 'stack' ? 'page' : undefined} onClick={goStack}>
        Stack
      </button>
      {tier && (
        <>
          <span className="crumb-rule" aria-hidden="true">
            /
          </span>
          <button type="button" className="crumb" aria-current={view.distance === 'tier' ? 'page' : undefined} onClick={() => goTier(tier.id)}>
            <span className="tier-mark">{tierMark(tier.id)}</span> <span className="crumb-name">{tier.label}</span>
          </button>
        </>
      )}
      {cluster && view.cluster && (
        <>
          <span className="crumb-rule" aria-hidden="true">
            /
          </span>
          <button type="button" className="crumb" aria-current="page" onClick={() => setView({ selected: null })}>
            {view.cluster} <span className="crumb-name">{cluster.label}</span>
          </button>
        </>
      )}
    </nav>
  );
}

/** The legend's squares keep the flat form of each mark: what the cubes show from above. */
function Legend() {
  const view = useView();
  // The faded state is named for what leaves tools out: a lens that leaves them out of reach, the filters, or both.
  const outOfReach = view.lens !== null && view.lens.value !== null;
  const filteredOut = view.only.length > 0 || isFiltered(view.filters);
  return (
    <div className="legend" role="group" aria-label="Decision class">
      <span className="legend-tag">Decision class</span>
      {DECISION_STEPS.map((step) => (
        <button
          key={step}
          type="button"
          className="legend-step"
          aria-pressed={view.only.includes(step)}
          title={`Leave ${STEP_NAMES[step]} at full strength`}
          onClick={() => toggleOnly(step)}
        >
          <span className={`square square-${step}`} aria-hidden="true" />
          {STEP_NAMES[step]}
        </button>
      ))}
      <span className="legend-step">
        <span className="square square-accent" aria-hidden="true" />
        Hover / selected
      </span>
      {(filteredOut || outOfReach) && (
        <span className="legend-step">
          <span className="square square-faded" aria-hidden="true" />
          {fadedName(outOfReach, filteredOut)}
        </span>
      )}
    </div>
  );
}

export const placeOf = (tool: string): string => {
  const mark = data.flat.marks.find((each) => each.tool === tool)!;
  const position = data.flat.marks.filter((each) => each.cluster === mark.cluster).indexOf(mark) + 1;
  return `${tierMark(mark.tier)} · ${mark.cluster} · ${String(position).padStart(2, '0')}`;
};

function HoverLabel({ size }: { size: WindowSize }) {
  const hover = useHover();
  if (!hover) return null;
  const tool = data.tools[hover.tool]!;
  const offset = hover.held ? constants.fingerLabelOffsetPx : constants.hoverLabelOffsetPx;
  // The label stands right of and above the mark, and comes back inside the window where it would run out.
  const left = Math.min(hover.x + offset, size.width - 232);
  const bottom = Math.min(size.height - hover.y + offset, size.height - 96);
  return (
    <div className="hover-label" style={{ left, bottom }} role="status">
      <span className="tag">{placeOf(hover.tool)}</span>
      <strong>{tool.label}</strong>
      <span className="hover-step">
        <span className={`square square-${tool.step}`} aria-hidden="true" />
        {STEP_NAMES[tool.step]}
      </span>
    </div>
  );
}

function DetailCard() {
  const view = useView();
  if (!view.selected) return null;
  const tool = data.tools[view.selected]!;
  const cluster = view.cluster ? data.clusters[view.cluster] : undefined;
  return (
    <aside className="card" aria-label={`Tool: ${tool.label}`}>
      <button type="button" className="card-close" aria-label="Close the detail card" onClick={() => setView({ selected: null })}>
        ×
      </button>
      <p className="tag">{placeOf(view.selected)}</p>
      <h2 className="card-title">{tool.label}</h2>
      <p className="card-step">
        <span className={`square square-${tool.step satisfies DecisionStep}`} aria-hidden="true" />
        {STEP_NAMES[tool.step]} · {tool.decisionClass}
      </p>
      <p className="card-text">{tool.capability}</p>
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
      </dl>
    </aside>
  );
}

/** `bare` leaves out the rail and the detail card: the page with the obelisk shows both another way, and says itself whether the legend is on. */
export function Hud({ size, layout, bare = false, legend }: { size: WindowSize; layout: PageLayout; bare?: boolean; legend?: boolean }) {
  const bar = layout === 'narrow' || layout === 'upright';
  return (
    <div className="hud" data-layout={layout} style={askedWindow ? { inset: 'auto', left: -tileCorner.x, top: -tileCorner.y, width: askedWindow.width, height: askedWindow.height } : undefined}>
      {bar && bare ? (
        <CrumbBar />
      ) : bar ? (
        <header className="bar">
          <span className="bar-title">Agentic OS tool framework</span>
          {layout === 'narrow' && <Breadcrumb />}
        </header>
      ) : (
        !bare && <Rail layout={layout} />
      )}
      {(!bar || (layout === 'upright' && !bare)) && <Breadcrumb away={bare} />}
      {(legend ?? !bar) && <Legend />}
      <HoverLabel size={size} />
      {!bare && <DetailCard />}
    </div>
  );
}
