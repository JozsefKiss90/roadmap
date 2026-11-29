import { useLayoutEffect, useRef } from 'react';
import ledgerJson from '../../ledger.json';
import { sourceRecord, unstopped } from './ledger.ts';
import type { Ledger } from './ledger.ts';
import { ActMarker, LedgerMark, Pager, RelatedMark } from './frame.tsx';
import type { PageSpec, Words } from './plan.ts';
import { report } from './probe.ts';
import { Drawing3D } from './three/Drawing3D.tsx';
import { playMotion } from './motion-paths.ts';

const ledger = ledgerJson as Ledger;

const GRADE_NAMES = { measured: 'Measured', modelled: 'Modelled', conceptual: 'Conceptual', commentary: 'Commentary' } as const;

/** Words, with each run a claim carries marked by the claim's id. */
function Runs({ words }: { words: Words }) {
  return words.map((run, i) => (typeof run === 'string' ? run : 'chrome' in run ? <span key={i} data-chrome="count">{run.chrome}</span> : <span key={i} data-claim={run.claim}>{run.text}</span>));
}

/** The grade's mark: the line and fill each grade is drawn with (spec.md, "Evidence grades"). */
function GradeGlyph({ grade }: { grade: PageSpec['grade'] }) {
  return (
    <svg className={`grade-glyph ${grade}`} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" />
    </svg>
  );
}

/**
 * The central drawing. With motion, its bars grow from the zero line and its values appear after them; under
 * reduced motion it is the still at once. The still is the drawing as its source holds it, so both carry the
 * same claims.
 */
function Drawing({ page }: { page: PageSpec }) {
  const holder = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = holder.current;
    if (!element) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    report.motion(still ? 'still' : 'moving');
    if (still) {
      report.settled(page.id);
      return;
    }
    const bars = [...element.querySelectorAll<SVGElement>('[data-grow]')];
    const values = [...element.querySelectorAll<SVGElement>('[data-value]')];
    // A clip that uncovers its drawing from left to right over data-reveal ms, and marks that fade in after data-appear ms.
    const reveals = [...element.querySelectorAll<SVGRectElement>('[data-reveal]')];
    const appears = [...element.querySelectorAll<SVGElement>('[data-appear]')];
    const animations = [
      ...bars.map((bar, i) => {
        bar.style.transformBox = 'view-box';
        bar.style.transformOrigin = `${bar.dataset.zero ?? 0}px 0px`;
        return bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 700, delay: i * 30, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' });
      }),
      ...values.map((value, i) => value.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 500 + i * 30, fill: 'backwards' })),
      ...playMotion(element),
      ...reveals.map((clip) => clip.animate([{ width: '0px' }, { width: `${clip.getAttribute('width')}px` }], { duration: Number(clip.dataset.reveal), easing: 'linear', fill: 'backwards' })),
      ...appears.map((mark) => mark.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: Number(mark.dataset.appear), fill: 'backwards' })),
    ];
    let live = true;
    // Leaving the page cancels its motion, which rejects these promises: that is not a fault, so nothing is reported.
    void Promise.all(animations.map((animation) => animation.finished)).then(
      () => live && report.settled(page.id),
      () => undefined,
    );
    return () => {
      live = false;
      animations.forEach((animation) => animation.cancel());
    };
  }, [page]);
  return <figure className="drawing" ref={holder} dangerouslySetInnerHTML={{ __html: page.drawing }} />;
}

/** A source mark: opens the source's record, and where in it the page's claims come from. */
function SourceMark({ page, mark }: { page: PageSpec; mark: PageSpec['sources'][number] }) {
  const { source, places, leavesOut } = sourceRecord(ledger, mark.id, page.number);
  const popover = `source-${page.id}-${source.id}`;
  return (
    <>
      <button type="button" className="source-mark" data-source-mark={source.id} popoverTarget={popover}>
        <span aria-hidden="true">↗</span> {mark.label}, {mark.places}
      </button>
      <div id={popover} className="source-record" popover="auto">
        <p className="record-title">{source.title}</p>
        <p>
          {source.publisher}, {source.year}. {unstopped(source.measures)}.
        </p>
        <p>
          <b>Where:</b> {places.join('; ')}.
        </p>
        <p>
          <b>What it leaves out:</b> {leavesOut.join(' ')}
        </p>
        <p className="record-small">
          {unstopped(source.licence)}. File: {source.file}
          {source.doi ? `, doi ${source.doi}` : ''}.
        </p>
      </div>
    </>
  );
}

/** One page: a fixed 16:9 panel with its act marker, grade, headline, words, central drawing and source marks. */
export function Page({ page }: { page: PageSpec }) {
  return (
    <article className="panel" data-page={page.id}>
      <header className="marks">
        <ActMarker page={page} />
        <div className="grade" data-grade={page.grade}>
          <GradeGlyph grade={page.grade} />
          {GRADE_NAMES[page.grade]}
        </div>
      </header>
      <h1 className="headline" data-headline>
        <Runs words={page.headline} />
      </h1>
      <p className="lede">
        <Runs words={page.lede} />
      </p>
      {page.three ? <Drawing3D page={page} scene={page.three} /> : <Drawing page={page} />}
      <footer className="sources">
        {page.sources.map((mark) => (
          <SourceMark key={mark.id} page={page} mark={mark} />
        ))}
        {page.sources.length === 0 && <LedgerMark page={page} />}
        <RelatedMark page={page} />
        <Pager id={page.id} />
      </footer>
    </article>
  );
}
