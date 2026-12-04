/**
 * The palette: the only place in the prototype where a colour is named. STUB values, taken from the
 * Jarvis layout prototype's ultraviolet obsidian (src/galaxy.js, C and HALO); the direction pass
 * (ticket 03) replaces them. ADR 0005: node kinds never reuse the four decision-class colours.
 *
 * Both themes name the same keys (a Node test holds them to it). To add a colour, add one line under
 * the asset's own heading in both themes.
 */
const dark = {
  // the asset prototype page: its stage and its HUD
  stage: '#07060F',
  uiPanel: '#12101F',
  uiLine: '#2E2858',
  uiInk: '#ECE9F8',
  uiMuted: '#9C97B8',
  uiAccent: '#AB9EFF',
  uiApproved: '#7FE0B0',
  uiReview: '#F2C46B',
  uiChanges: '#FF8A7A',
  uiNotStarted: '#6F6A8C',
  // L0.1 void-backdrop: near-black indigo to violet, faint vignette
  voidDeep: '#04030B',
  voidHorizon: '#1C1440',
  voidGlow: '#3A2580',
  voidVignette: '#000000',
} as const;

const light: Record<keyof typeof dark, string> = {
  stage: '#E9E6F4',
  uiPanel: '#F7F5FC',
  uiLine: '#CFC8EA',
  uiInk: '#1A1730',
  uiMuted: '#5C5778',
  uiAccent: '#4A2CF0',
  uiApproved: '#1E8A5A',
  uiReview: '#9A6A00',
  uiChanges: '#B3362A',
  uiNotStarted: '#8A86A0',
  voidDeep: '#120E2A',
  voidHorizon: '#3B2F78',
  voidGlow: '#6A55C8',
  voidVignette: '#0A0818',
};

export type PaletteName = keyof typeof dark;
export const PALETTE: Readonly<Record<'light' | 'dark', Readonly<Record<PaletteName, string>>>> = { dark, light };
