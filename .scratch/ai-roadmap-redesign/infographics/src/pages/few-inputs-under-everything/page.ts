/**
 * Page 3 of the page plan, "A few inputs sit under every agent" (shift act, conceptual): the AI stack of the
 * OECD competition paper's figure 3, pulled apart in 3D (Stack3D.tsx), with its still from diagrams/.
 */
import type { PageSpec } from '../../plan.ts';
import still from '../../../../diagrams/03-few-inputs-under-everything.html?raw';
import { Stack3D } from './Stack3D.tsx';
import './page.css';

const svg = /<svg[\s\S]*<\/svg>/.exec(still)?.[0];
if (!svg) throw new Error('diagrams/03-few-inputs-under-everything.html holds no <svg>.');

export const fewInputsUnderEverything: PageSpec = {
  id: 'few-inputs-under-everything',
  number: 3,
  act: 'shift',
  headline: ['A few inputs sit under every agent'],
  lede: [
    { claim: 'comp-agentic-layer', text: 'Agents sit at the top of the AI stack and draw on every layer below.' },
    ' ',
    { claim: 'comp-bottlenecks', text: 'Where few suppliers hold an input, it can become a bottleneck.' },
  ],
  grade: 'conceptual',
  sources: [{ id: 'oecd-competition', label: 'OECD 2026', places: 'figure 3, pp. 14–20' }],
  drawing: svg,
  three: Stack3D,
};
