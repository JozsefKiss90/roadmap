/**
 * Writes diagrams/tokens.css from the repo's style guide. The standalone drawings link it and the built set
 * imports it, so both take every colour and font from the same named tokens.
 *
 * Usage, from infographics/: npm run tokens
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readTokens, tokensCss } from '../src/tokens.ts';

const featureDir = path.resolve(import.meta.dirname, '../..');
const styleGuide = path.resolve(featureDir, '../../references/style-guide.md');
const out = path.join(featureDir, 'diagrams', 'tokens.css');
writeFileSync(out, tokensCss(readTokens(readFileSync(styleGuide, 'utf8')), 'references/style-guide.md'));
console.log(`wrote ${path.relative(featureDir, out)}`);
