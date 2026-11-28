/**
 * spec: the tokens of DESIGN.md the stack page draws with outside the glass. The glass itself, the
 * plate, the cells and the cubes, has its values in asset/glass.ts.
 * The page with the obelisk sets them anew for its light mode (theme.ts).
 */
export const TOKENS: Record<'stage' | 'plateTop' | 'plateTopLit' | 'plateSide' | 'plateSideLit' | 'cellFloor' | 'rim' | 'rimLit' | 'accent' | 'count' | 'ink' | 'inkStrong' | 'muted', string> = {
  stage: '#0D0D0E',
  plateTop: '#1A1B20',
  plateTopLit: '#282A31',
  plateSide: '#101116',
  plateSideLit: '#242630',
  cellFloor: '#16171B',
  rim: '#414550',
  rimLit: '#777E8B',
  accent: '#4DF0B4',
  count: '#F5C842',
  ink: '#E6E2DA',
  inkStrong: '#0B0B0C',
  muted: '#9C9890',
};

/** `#RRGGBB` as three numbers from 0 to 1, in sRGB: the shaders work in sRGB and write it out as it is. */
export function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
