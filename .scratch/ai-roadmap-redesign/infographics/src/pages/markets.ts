/**
 * The Markets act (pages 16 to 18 of the page plan, ticket 09): who captures the value. Each page's central
 * drawing is its standalone source in diagrams/, written by scripts/draw-markets.ts.
 */
import type { PageSpec } from '../plan.ts';
import fourWays from '../../../diagrams/16-four-ways-competition-weakens.html?raw';
import knowledgeFlows from '../../../diagrams/17-working-knowledge-flows.html?raw';
import openWeightsExit from '../../../diagrams/18-open-weights-exit.html?raw';
import './markets.css';

/** The <svg> of a standalone drawing (as plan.ts does). */
function svgOf(html: string): string {
  const svg = /<svg[\s\S]*<\/svg>/.exec(html)?.[0];
  if (!svg) throw new Error('A drawing source holds no <svg>.');
  return svg;
}

export const MARKETS_PAGES: PageSpec[] = [
  {
    id: 'four-ways-competition-weakens',
    number: 16,
    act: 'markets',
    headline: ['Competition in agentic AI can weaken through inputs, lock-in, steering and co-ordination'],
    lede: ['Where a supplier can disadvantage a rival or a user. The OECD paper names each mechanism and where to find it; it measures none of them.'],
    grade: 'conceptual',
    sources: [{ id: 'oecd-competition', label: 'OECD 2026, Competition and agentic AI', places: 'pp. 20–34' }],
    drawing: svgOf(fourWays),
  },
  {
    id: 'working-knowledge-flows',
    number: 17,
    act: 'markets',
    headline: ['A company’s working knowledge flows to its model provider'],
    lede: ['What leaves the company when it feeds a hosted model, what the provider does with it, and where the flow can be stopped. One commentator’s account, beside the OECD paper.'],
    grade: 'commentary',
    sources: [
      { id: 'source-1', label: 'Video transcript on AI labs', places: 'positions 20–77%' },
      { id: 'oecd-competition', label: 'OECD 2026', places: 'pp. 16–31' },
    ],
    drawing: svgOf(knowledgeFlows),
  },
  {
    id: 'open-weights-exit',
    number: 18,
    act: 'markets',
    headline: ['Some companies are moving sensitive work to open-weights models'],
    lede: ['The shares are one commentator’s, from one company and one unnamed survey. The set-up described keeps sensitive work away from the provider.'],
    grade: 'commentary',
    sources: [
      { id: 'source-1', label: 'Video transcript on AI labs', places: 'positions 48–82%' },
      { id: 'oecd-competition', label: 'OECD 2026', places: 'pp. 15–23' },
    ],
    drawing: svgOf(openWeightsExit),
  },
];
