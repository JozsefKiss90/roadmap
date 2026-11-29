/**
 * The set's frame (ticket 03): the act marker with the page's place in the set, the controls that move between
 * pages, the empty panel of a page not built yet, and the source mark of the two frame pages, which opens every
 * source. Moving between pages is moving between addresses (#<page id>); main.tsx follows the address.
 */
import { useEffect } from 'react';
import ledgerJson from '../../ledger.json';
import { unstopped } from './ledger.ts';
import type { Ledger } from './ledger.ts';
import { ACTS, plainText } from './plan.ts';
import type { ActId, PageSpec } from './plan.ts';
import { report } from './probe.ts';
import { relatedPages } from './related.ts';
import { firstOfAct, neighbour, SET } from './set.ts';
import type { SetPage } from './set.ts';
import './frame.css';

const ledger = ledgerJson as Ledger;
const GRADE_NAMES = { measured: 'Measured', modelled: 'Modelled', conceptual: 'Conceptual', commentary: 'Commentary' } as const;

/** The act marker: the arc's acts, each a link to its first page, the current act named, and the page's place in the set. */
export function ActMarker({ page }: { page: { number: number; act: ActId } }) {
  const act = ACTS.find((each) => each.id === page.act);
  return (
    <div className="act-marker" data-act-marker={page.act}>
      <ol className="arc" aria-label="The arc">
        {ACTS.map((each) => {
          const first = firstOfAct(each.id);
          return (
            <li key={each.id} className={each.id === page.act ? 'current' : undefined}>
              <a href={first ? `#${first.id}` : undefined} aria-label={each.name} data-nav="act" />
            </li>
          );
        })}
      </ol>
      <span className="act-name">{act?.name}</span>
      <span className="position" data-chrome="position">
        {page.number} / {SET.length}
      </span>
    </div>
  );
}

/** The on-page controls: back to the arc map, the page before and the page after. */
export function Pager({ id }: { id: string }) {
  const before = neighbour(id, -1);
  const after = neighbour(id, 1);
  const index = SET[0];
  const link = (to: SetPage | undefined, nav: string, glyph: string, label: string) =>
    to ? (
      <a className="pager-link" href={`#${to.id}`} data-nav={nav} aria-label={`${label}: page ${to.number}`}>
        {glyph}
      </a>
    ) : (
      <span className="pager-link" aria-hidden="true" data-nav={nav} data-disabled>
        {glyph}
      </span>
    );
  return (
    <nav className="pager" aria-label="Pages">
      {link(index && index.id !== id ? index : undefined, 'index', '↖', 'The arc map')}
      {link(before, 'prev', '←', 'Previous')}
      {link(after, 'next', '→', 'Next')}
    </nav>
  );
}

/**
 * The cross-references of a page: a mark that opens the pages it shares a finding with, each a link to its
 * address with one shared finding in the ledger's words. A page that shares none has no mark.
 */
export function RelatedMark({ page }: { page: PageSpec }) {
  const related = relatedPages(page.number);
  if (related.length === 0) return null;
  const popover = `related-${page.id}`;
  return (
    <>
      <button type="button" className="source-mark" data-related-mark popoverTarget={popover} aria-label={`Related pages: ${related.length}`}>
        <span aria-hidden="true">⇄</span> Related
      </button>
      <div id={popover} className="source-record related-record" popover="auto">
        <p className="record-title">Pages that share a finding with this one</p>
        <ul>
          {related.map(({ page: other, findings, thread }) => (
            <li key={other.id}>
              <a href={`#${other.id}`} data-related-page={other.number}>
                <span className="related-number">{other.number}</span> {other.built ? plainText(other.built.headline) : other.headline}
              </a>
              <p className="related-thread">
                {thread}
                {findings > 1 ? ` And ${findings - 1} more.` : ''}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** A page not built yet: its act marker, place and planned headline, and an empty panel where its drawing will be. */
export function Placeholder({ page }: { page: SetPage }) {
  useEffect(() => {
    report.motion('still');
    report.settled(page.id);
  }, [page]);
  return (
    <article className="panel placeholder" data-page={page.id} data-placeholder>
      <header className="marks">
        <ActMarker page={page} />
      </header>
      <h1 className="headline" data-headline>
        {page.headline}
      </h1>
      <p className="lede">Not built yet.</p>
      <div className="placeholder-drawing" aria-hidden="true" />
      <footer className="sources">
        <Pager id={page.id} />
      </footer>
    </article>
  );
}

/** The source mark of a page that draws on every source: it opens the list of the ledger's sources. */
export function LedgerMark({ page }: { page: PageSpec }) {
  const popover = `source-${page.id}-ledger`;
  return (
    <>
      <button type="button" className="source-mark" data-source-mark="ledger" popoverTarget={popover}>
        <span aria-hidden="true">↗</span> Claims ledger, every source
      </button>
      <div id={popover} className="source-record ledger-record" popover="auto">
        <p className="record-title">The claims ledger’s sources</p>
        <ul>
          {ledger.sources.map((source) => (
            <li key={source.id}>
              <b>{source.title}</b>. {source.publisher}, {source.year}. {GRADE_NAMES[source.grade]}. Measures: {unstopped(source.measures)}. {unstopped(source.licence)}. File: {source.file}.
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
