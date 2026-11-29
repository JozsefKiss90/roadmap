/**
 * Page 7 of the page plan, "The visible exposure is a fifth of the whole" (exposure act, modelled): Project
 * Iceberg's visible and hidden exposure as one iceberg in 3D (Iceberg3D.tsx), with its still from diagrams/.
 */
import type { PageSpec } from '../../plan.ts';
import still from '../../../../diagrams/07-visible-is-a-fifth.html?raw';
import { Iceberg3D } from './Iceberg3D.tsx';

const svg = /<svg[\s\S]*<\/svg>/.exec(still)?.[0];
if (!svg) throw new Error('diagrams/07-visible-is-a-fifth.html holds no <svg>.');

export const visibleIsAFifth: PageSpec = {
  id: 'visible-is-a-fifth',
  number: 7,
  act: 'exposure',
  headline: [{ claim: 'ice-fivefold', text: 'The visible exposure is a fifth of the whole' }],
  lede: [
    { claim: 'ice-technical-exposure', text: 'The Iceberg Index measures technical exposure: the wage value of skills that AI tools can perform.' },
    ' ',
    { claim: 'ice-not-forecast', text: 'It does not measure displacement, or when adoption happens.' },
  ],
  grade: 'modelled',
  sources: [{ id: 'iceberg', label: 'Project Iceberg 2025', places: 'printed pp. 1, 6, 8 and 10' }],
  drawing: svg,
  three: Iceberg3D,
};
