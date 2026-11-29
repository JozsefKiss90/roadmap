/**
 * The named tokens of the infographics, read from the repo's style guide (references/style-guide.md).
 *
 * The first prototype draws in the guide's light "Ivory and cobalt" skin (spec.md, "Identity for the first
 * prototype"). No colour or font value is written into a page or a drawing: they use the custom properties
 * this module writes, and the values come from the guide's tables. The colouring ticket changes the values
 * here, or the guide, and no page.
 */

/** The semantic colour roles the infographics use, as the guide names them. */
export const COLOUR_ROLES = ['paper', 'paper-2', 'ink', 'ink-strong', 'muted', 'soft', 'rule', 'rule-solid', 'accent', 'accent-tint', 'link'] as const;

/** The typography roles, and the generic family each falls back to (the guide's "Font source", system mode). */
export const FONT_ROLES = { title: 'serif', 'node-name': 'system-ui, sans-serif', sublabel: 'ui-monospace, monospace' } as const;

export type Tokens = { colours: Record<string, string>; fonts: Record<string, string>; strokes: Record<string, string> };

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

/** Reads the tokens from the text of the style guide. Fails when a role the infographics use is missing. */
export function readTokens(styleGuide: string): Tokens {
  const colours: Record<string, string> = {};
  for (const [role, , light] of tableAfter(styleGuide, '### Semantic roles')) {
    if (role && light) colours[codeSpan(role)] = codeSpan(light);
  }
  const fonts: Record<string, string> = {};
  for (const [role, family] of tableAfter(styleGuide, '## Typography')) {
    if (role && family) fonts[codeSpan(role)] = family.replace(/\s*\(.*?\)/g, ''); // "Geist (sans)" names the family Geist
  }
  const strokes: Record<string, string> = {};
  for (const [token, value] of tableAfter(styleGuide, '## Stroke, radius, spacing')) {
    if (token && value) strokes[codeSpan(token)] = codeSpan(value);
  }
  for (const role of COLOUR_ROLES) if (!colours[role]) throw new Error(`The style guide gives no light value for the colour role "${role}".`);
  for (const role of Object.keys(FONT_ROLES)) if (!fonts[role]) throw new Error(`The style guide gives no family for the type role "${role}".`);
  return { colours, fonts, strokes };
}

/** The tokens as CSS custom properties on :root. */
export function tokensCss({ colours, fonts, strokes }: Tokens, from: string): string {
  const lines = [
    `/* Generated from ${from} by scripts/write-tokens.ts. Do not edit: change the style guide and run npm run tokens. */`,
    ':root {',
    ...COLOUR_ROLES.map((role) => `  --${role}: ${colours[role]};`),
    ...Object.entries(FONT_ROLES).map(([role, generic]) => `  --font-${role}: '${fonts[role]}', ${generic};`),
    ...Object.entries(strokes)
      .filter(([token]) => /^(stroke|radius)-/.test(token))
      .map(([token, value]) => `  --${token}: ${value}${token.startsWith('radius-') ? 'px' : ''};`),
    '}',
  ];
  return `${lines.join('\n')}\n`;
}
