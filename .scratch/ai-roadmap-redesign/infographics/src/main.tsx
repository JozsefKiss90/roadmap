import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../diagrams/tokens.css';
import './fonts.css';
import './styles.css';
import { Page } from './Page.tsx';
import { PAGES } from './plan.ts';
import { installProbe, report } from './probe.ts';

/** The page an address names (#<page id>), or the first page. */
const pageAt = (hash: string) => PAGES.find((page) => page.id === decodeURIComponent(hash.replace(/^#/, ''))) ?? PAGES[0];

/** The set: one page per address, the 1920×1080 panel scaled to fit the window. */
function App() {
  const [page, setPage] = useState(() => pageAt(location.hash));
  useEffect(() => {
    const onHash = () => setPage(pageAt(location.hash));
    const fit = () => document.documentElement.style.setProperty('--scale', String(Math.min(innerWidth / 1920, innerHeight / 1080)));
    fit();
    addEventListener('hashchange', onHash);
    addEventListener('resize', fit);
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('resize', fit);
    };
  }, []);
  if (!page) return null;
  report.page(page.id);
  return (
    <main className="stage">
      <Page key={page.id} page={page} />
    </main>
  );
}

installProbe();
const root = document.getElementById('app');
if (!root) throw new Error('The page has no #app.');
createRoot(root).render(<App />);
