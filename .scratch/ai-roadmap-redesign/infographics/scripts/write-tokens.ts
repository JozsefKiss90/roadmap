/**
 * Writes diagrams/tokens.css from the set's identity (identity.json) and the stroke widths and radii of the
 * repo's style guide. The standalone drawings link it and the built set imports it, so both take every colour
 * and font from the same named tokens.
 *
 * Usage, from infographics/: npm run tokens
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readIdentity, readStrokes, tokensCss } from '../src/tokens.ts';

const featureDir = path.resolve(import.meta.dirname, '../..');
const styleGuide = path.resolve(featureDir, '../../references/style-guide.md');
const plan = JSON.parse(readFileSync(path.join(featureDir, 'page-plan.json'), 'utf8')) as { pages: { act: string }[] };
const acts = [...new Set(plan.pages.map((page) => page.act))];
const out = path.join(featureDir, 'diagrams', 'tokens.css');
writeFileSync(out, tokensCss(readIdentity(readFileSync(path.join(featureDir, 'identity.json'), 'utf8'), acts), readStrokes(readFileSync(styleGuide, 'utf8'))));
console.log(`wrote ${path.relative(featureDir, out)}`);
