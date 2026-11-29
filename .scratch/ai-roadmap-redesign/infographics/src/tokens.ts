/**
 * The named tokens of the infographics. Colour and type are the set's own identity, held in identity.json at the
 * feature root (ticket 14); stroke widths and radii are read from the repo's style guide
 * (references/style-guide.md), which the set does not change.
 *
 * No colour or font value is written into a page or a drawing: they use the custom properties this module
 * writes. A page's accent is its act's colour: the element that carries data-act (the document in the built set
 * and in a standalone drawing, an act's group on the arc map) sets --accent for everything inside it.
 */

/** The semantic colour roles the identity must give. */
export const COLOUR_ROLES = ['paper', 'paper-2', 'ink', 'ink-strong', 'muted', 'soft', 'rule', 'rule-solid', 'link'] as const;

/** The typography roles. */
export const FONT_ROLES = ['title', 'node-name', 'sublabel'] as const;

/** The evidence grades drawn with a broken line; measured and modelled are solid. */
export const DASHED_GRADES = ['conceptual', 'commentary'] as const;

type Face = { family: string; generic: string };

export type Identity = {
  name: string;
  scheme: 'dark' | 'light';
  colours: Record<(typeof COLOUR_ROLES)[number], string>;
  accent: { default: string; tintShare: number };
  acts: Record<string, string>;
  grades: Record<(typeof DASHED_GRADES)[number], { dash: string; small: string }>;
  masks: { keep: string; cut: string };
  fonts: Record<(typeof FONT_ROLES)[number], Face> & { web: string; titleScale: number };
};

/** A 3D drawing reads these tokens as colours, and can read only an opaque hex value (three/colours.ts). */
const OPAQUE = /^#[0-9a-f]{6}$/i;

/** Reads the identity from the text of identity.json. Fails when a role is missing, or when a colour a 3D drawing reads is not an opaque hex. */
export function readIdentity(json: string, acts: readonly string[]): Identity {
  const identity = JSON.parse(json) as Identity;
  for (const role of COLOUR_ROLES) if (!identity.colours?.[role]) throw new Error(`The identity gives no colour for the role "${role}".`);
  if (!(identity.fonts?.titleScale > 0)) throw new Error('The identity gives no titleScale for its title face.');
  for (const role of FONT_ROLES) if (!identity.fonts?.[role]?.family) throw new Error(`The identity gives no family for the type role "${role}".`);
  for (const act of acts) if (!identity.acts?.[act]) throw new Error(`The identity gives no colour for the act "${act}".`);
  for (const grade of DASHED_GRADES) if (!identity.grades?.[grade]?.dash || !identity.grades[grade].small) throw new Error(`The identity gives no line for the grade "${grade}".`);
  const opaque = { paper: identity.colours.paper, ink: identity.colours.ink, muted: identity.colours.muted, accent: identity.accent?.default, ...Object.fromEntries(acts.map((act) => [`act ${act}`, identity.acts[act]])) };
  for (const [name, value] of Object.entries(opaque)) if (!OPAQUE.test(value ?? '')) throw new Error(`The identity's ${name} is not an opaque hex colour ("${value}").`);
  return identity;
}

/** The rows of the markdown table that follows `heading`, as arrays of trimmed cells. */
function tableAfter(markdown: string, heading: string): string[][] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start < 0) throw new Error(`The style guide has no heading "${heading}".`);
  const rows: string[][] = [];
  let inTable = false;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('|')) {
      inTable = true;
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
      if (!cells.every((cell) => /^:?-+:?$/.test(cell))) rows.push(cells);
    } else if (inTable) break;
  }
  return rows.slice(1); // the header row
}

/** The text inside a cell's `code span`, or the cell as it is. */
const codeSpan = (cell: string): string => /`([^`]+)`/.exec(cell)?.[1] ?? cell;

/** The stroke widths and radii of the style guide, by token name. */
export function readStrokes(styleGuide: string): Record<string, string> {
  const strokes: Record<string, string> = {};
  for (const [token, value] of tableAfter(styleGuide, '## Stroke, radius, spacing')) {
    if (token && value && /^(stroke|radius)-/.test(codeSpan(token))) strokes[codeSpan(token)] = codeSpan(value);
  }
  return strokes;
}

/** The tint of an accent: a share of it over whatever is behind. */
const tint = (share: number): string => `color-mix(in srgb, var(--accent) ${Math.round(share * 100)}%, transparent)`;

/** The tokens as CSS custom properties: the identity on :root, and each act's accent on whatever carries data-act. */
export function tokensCss(identity: Identity, strokes: Record<string, string>): string {
  const lines = [
    `/* Generated from identity.json ("${identity.name}") and references/style-guide.md by scripts/write-tokens.ts. Do not edit: change identity.json and run npm run tokens. */`,
    ':root {',
    `  color-scheme: ${identity.scheme};`,
    ...COLOUR_ROLES.map((role) => `  --${role}: ${identity.colours[role]};`),
    `  --accent: ${identity.accent.default};`,
    `  --accent-tint: ${tint(identity.accent.tintShare)};`,
    ...Object.entries(identity.acts)
      .filter(([act]) => act !== 'about')
      .map(([act, colour]) => `  --act-${act}: ${colour};`),
    ...DASHED_GRADES.flatMap((grade) => [`  --dash-${grade}: ${identity.grades[grade].dash};`, `  --dash-${grade}-small: ${identity.grades[grade].small};`]),
    `  --mask-keep: ${identity.masks.keep};`,
    `  --mask-cut: ${identity.masks.cut};`,
    // Every size set in the title face is multiplied by this: the pages were laid out for a narrower face.
    `  --title-scale: ${identity.fonts.titleScale};`,
    ...FONT_ROLES.map((role) => `  --font-${role}: '${identity.fonts[role].family}', ${identity.fonts[role].generic};`),
    ...Object.entries(strokes).map(([token, value]) => `  --${token}: ${value}${token.startsWith('radius-') ? 'px' : ''};`),
    '}',
    // The tint is declared again with each accent: a custom property is worked out where it is declared.
    ...Object.keys(identity.acts)
      .filter((act) => act !== 'about')
      .map((act) => `[data-act='${act}'] { --accent: var(--act-${act}); --accent-tint: ${tint(identity.accent.tintShare)}; }`),
  ];
  return `${lines.join('\n')}\n`;
}
