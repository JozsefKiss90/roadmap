/**
 * Page 19 of the page plan, "What keeps AI disruption in balance" (balance act, conceptual): the owner's image
 * redrawn, with its scale in 3D (Scale3D.tsx) and its still from diagrams/.
 */
import type { PageSpec } from '../../plan.ts';
import still from '../../../../diagrams/19-what-keeps-it-in-balance.html?raw';
import { Scale3D } from './Scale3D.tsx';
import './page.css';

const svg = /<svg[\s\S]*<\/svg>/.exec(still)?.[0];
if (!svg) throw new Error('diagrams/19-what-keeps-it-in-balance.html holds no <svg>.');

export const whatKeepsItInBalance: PageSpec = {
  id: 'what-keeps-it-in-balance',
  number: 19,
  act: 'balance',
  headline: [{ claim: 'bal-thesis', text: 'Human residuals shape displacement; feedback loops decide adjustment' }],
  lede: [{ claim: 'brief-image-oecd-link', text: 'The drawing meets the OECD studies at workflow redesign, the mix of automation and augmentation, and education.' }],
  grade: 'conceptual',
  sources: [
    { id: 'balance-image', label: 'Balance image', places: 'every part' },
    { id: 'owner-brief', label: 'Owner’s brief', places: 'first paragraph' },
  ],
  drawing: svg,
  three: Scale3D,
};
