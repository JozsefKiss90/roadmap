import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../diagrams/tokens.css';
import './fonts.css';
import './styles.css';
import { Placeholder } from './frame.tsx';
import { Page } from './Page.tsx';
import { installProbe, report } from './probe.ts';
import { neighbour, pageAt, SET } from './set.ts';

/** The page a key moves to from a page: the arrow keys and Page Up/Down step, Home and End jump to the ends. */
function pageForKey(key: string, id: string) {
  if (key === 'ArrowRight' || key === 'PageDown') return neighbour(id, 1);
  if (key === 'ArrowLeft' || key === 'PageUp') return neighbour(id, -1);
  if (key === 'Home') return SET[0];
  if (key === 'End') return SET.at(-1);
  return undefined;
}

/** The set: one page per address, the 1920×1080 panel scaled to fit the window. */
function App() {
  const [page, setPage] = useState(() => pageAt(location.hash));
  useEffect(() => {
    const onHash = () => setPage(pageAt(location.hash));
    const fit = () => document.documentElement.style.setProperty('--scale', String(Math.min(innerWidth / 1920, innerHeight / 1080)));
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const to = pageForKey(event.key, pageAt(location.hash).id);
      if (!to) return;
      event.preventDefault();
      location.hash = to.id;
    };
    fit();
    addEventListener('hashchange', onHash);
    addEventListener('resize', fit);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('resize', fit);
      removeEventListener('keydown', onKey);
    };
  }, []);
  // The page's accent is its act's colour: tokens.css sets it on whatever carries data-act.
  document.documentElement.dataset.act = page.act;
  report.page(page.id);
  return <main className="stage">{page.built ? <Page key={page.id} page={page.built} /> : <Placeholder key={page.id} page={page} />}</main>;
}

installProbe();
const root = document.getElementById('app');
if (!root) throw new Error('The page has no #app.');
createRoot(root).render(<App />);
