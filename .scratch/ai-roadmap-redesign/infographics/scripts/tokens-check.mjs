/**
 * Checks the identity (ticket 14) without a browser:
 *  - no page or drawing holds a colour or font value: the sources under src/ and the draw scripts name tokens
 *    only. src/fonts.css is the one file that names families, because it declares their files; it must declare
 *    the identity's families and no other.
 *  - the identity keeps the text half of the contrast contract against its own grounds: 4.5:1 for every text
 *    colour, an act's colour included (a page's accent is used for text). The marks' 3:1 is measured on the
 *    built pages, by check.mjs measurement 5.
 *  - the identity names no colour for an evidence grade, only a line, and the two broken lines differ enough
 *    to be told apart in greyscale.
 *
 * Usage, from infographics/: npm run check:tokens. check.mjs runs the same faults as its measurement "t".
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const infographicsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const featureDir = path.resolve(infographicsDir, '..');

/** Every file under a directory, by path. */
const filesUnder = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));

/** The sources that make a page or a drawing. The check's own scripts make neither. */
const sources = () => [
  ...filesUnder(path.join(infographicsDir, 'src')).filter((file) => /\.(ts|tsx|css)$/.test(file)),
  ...filesUnder(path.join(infographicsDir, 'scripts')).filter((file) => file.endsWith('.ts')),
];

/** A colour written as a value: hex, or a colour function with numbers in it. color-mix() of tokens is not one. */
const COLOUR_VALUE = /#[0-9a-f]{3,8}\b|\b0x[0-9a-f]{6}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\(\s*[\d.a-z]/gi;
/** A colour written as a name, where a paint is given. */
const COLOUR_NAME = /\b(?:fill|stroke|color|background(?:-color)?)\s*[:=]\s*["']?(?:white|black|red|green|blue|grey|gray|yellow|orange|purple)\b|\bnew Color\(\s*['"]/gi;
/** A family written as a value: font-family, or the font shorthand, that is not a token or `inherit`. */
const FAMILY_VALUE = /\bfont(?:-family|Family)?\s*[:=](?!\s*["']?(?:var\(--font-[a-z-]+\)\s*[;}"']|inherit\b))[^;}]*/gi;

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The faults of the identity and of the sources that must take everything from it. */
export function tokenFaults() {
  const identity = JSON.parse(readFileSync(path.join(featureDir, 'identity.json'), 'utf8'));
  const families = ['title', 'node-name', 'sublabel'].map((role) => identity.fonts[role].family);
  const faults = [];

  for (const file of sources()) {
    const name = path.relative(infographicsDir, file).replace(/\\/g, '/');
    const text = readFileSync(file, 'utf8');
    if (name === 'src/fonts.css') {
      const declared = [...new Set([...text.matchAll(/font-family:\s*'([^']+)'/g)].map((match) => match[1]))];
      for (const family of families) if (!declared.includes(family)) faults.push(`${name} does not declare the identity's family ${family}`);
      for (const family of declared) if (!families.includes(family)) faults.push(`${name} declares ${family}, which the identity does not use`);
      continue;
    }
    text.split(/\r?\n/).forEach((line, i) => {
      // An HTML character reference (&#8594;) and a link to an address (#page-id) are not colours.
      const colours = [...(line.replace(/&#\w+;|href="#[^"]*"|url\(#[^)]*\)|`#\$\{/g, '').match(COLOUR_VALUE) ?? []), ...(line.match(COLOUR_NAME) ?? [])].filter((value) => !/^#\d+$/.test(value) || value.length === 4 || value.length === 7);
      for (const value of colours) faults.push(`${name}:${i + 1} holds the colour value ${value}`);
      if (/\.css$/.test(name) || /font-family|fontFamily|font:/.test(line)) for (const value of line.match(FAMILY_VALUE) ?? []) faults.push(`${name}:${i + 1} holds a font value (${value.trim().slice(0, 50)})`);
      for (const family of families) if (new RegExp(`['"]${family}['"]|family=${family.replace(/ /g, '\\+')}`).test(line)) faults.push(`${name}:${i + 1} names the family ${family}`);
    });
  }

  // The contrast contract, against the identity's own grounds.
  const { colours, acts, accent } = identity;
  // The ratios below are worked out from six-digit hex values; anything else would pass unmeasured.
  const { rule: _hairline, ...measured } = colours; // the hairline is translucent by design and is never a ground or a text colour
  const unmeasured = Object.entries({ ...measured, accent: accent.default, ...Object.fromEntries(Object.entries(acts).filter(([act]) => act !== 'about')) }).filter(([, value]) => !/^#[0-9a-f]{6}$/i.test(value));
  if (unmeasured.length > 0) return [...faults, ...unmeasured.map(([role, value]) => `the identity's ${role} is not a six-digit hex colour ("${value}")`)];
  const text = { ink: colours.ink, muted: colours.muted, soft: colours.soft, link: colours.link, accent: accent.default, ...Object.fromEntries(Object.entries(acts).filter(([act]) => act !== 'about').map(([act, colour]) => [`act ${act}`, colour])) };
  for (const ground of ['paper', 'paper-2']) {
    for (const [role, colour] of Object.entries(text)) {
      const got = ratio(colour, colours[ground]);
      if (got < 4.5) faults.push(`${role} (${colour}) on ${ground} is ${got.toFixed(2)}:1, under 4.5:1`);
    }
  }
  // Text set on a fill of ink or of an accent is in ink-strong.
  for (const [role, colour] of Object.entries(text)) {
    if (role === 'muted' || role === 'soft' || role === 'link') continue;
    const got = ratio(colours['ink-strong'], colour);
    if (got < 4.5) faults.push(`ink-strong on ${role} (${colour}) is ${got.toFixed(2)}:1, under 4.5:1`);
  }

  // The grades: line and fill only, and the two broken lines are not the same line.
  const { conceptual, commentary } = identity.grades;
  for (const [grade, line] of Object.entries({ conceptual, commentary })) {
    for (const size of ['dash', 'small']) if (!/^[\d.]+ [\d.]+$/.test(line[size] ?? '')) faults.push(`the grade ${grade} has no ${size} line ("${line[size]}")`);
  }
  for (const size of ['dash', 'small']) {
    if (!conceptual?.[size] || !commentary?.[size]) continue;
    const on = (line) => Number(line[size].split(' ')[0]);
    // A dash is told from a dot when it is at least three times as long.
    if (on(conceptual) < 3 * on(commentary)) faults.push(`the ${size} lines of conceptual (${conceptual[size]}) and commentary (${commentary[size]}) are too alike to tell apart without colour`);
  }
  return faults;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const faults = tokenFaults();
  for (const fault of faults) console.log(`FAIL  ${fault}`);
  console.log(faults.length === 0 ? 'PASS  no page or drawing holds a colour or font value; the identity keeps its contrast and its grades' : `${faults.length} fault(s)`);
  process.exit(faults.length === 0 ? 0 : 1);
}
