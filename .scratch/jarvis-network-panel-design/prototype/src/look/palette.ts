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
  // meta prototype: the page around the panel, as the Jarvis prototype's night console (template.html)
  metaBg: '#08070E',
  metaPanel: '#0F0D1A',
  metaSunk: '#16132A',
  metaLine: '#2B2746',
  metaSoft: '#1D1A33',
  metaInk: '#ECE9F8',
  metaMute: '#8F8AAD',
  metaFaint: '#3B3659',
  metaMark: '#9D8CFF',
  metaMarkInk: '#0D0A1F',
  metaHi: '#AB9EFF',
  metaFlare: '#FF8A3D',
  metaKTool: '#F4F1FF',
  metaKNeed: '#6E8DFF',
  metaKCluster: '#D78AF5',
  metaKTier: '#9D8CFF',
  metaKNote: '#F2B3C6',
  metaShadow: '#080614',
  // meta prototype: grey stand-ins for assets not yet approved, and their tags
  metaStandIn: '#6E6E76',
  metaStandInLit: '#B4B4BC',
  metaStandInDim: '#46464D',
  metaStandInLine: '#8C8C94',
  metaStandInVoid: '#55555C',
  metaStandInTag: '#9A9AA2',
  metaStandInLight: '#FFFFFF',
  metaStandInGround: '#202024',
  // meta prototype: the SVG fallback radial, kept as is (the disc is dark in both themes)
  metaFallbackPlate: '#1A1730',
  metaFallbackPlateAlt: '#1E1A36',
  metaFallbackLine: '#2B2746',
  metaFallbackTool: '#F4F1FF',
  metaFallbackNeed: '#6E8DFF',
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
  // meta prototype: the page, as the Jarvis prototype's lavender sheet
  metaBg: '#ECEBF3',
  metaPanel: '#F9F8FD',
  metaSunk: '#F1EFF8',
  metaLine: '#CFCADF',
  metaSoft: '#E4E1EE',
  metaInk: '#17142A',
  metaMute: '#625E7A',
  metaFaint: '#C9C4DB',
  metaMark: '#4A2CF0',
  metaMarkInk: '#FFFFFF',
  metaHi: '#4A2CF0',
  metaFlare: '#C94A06',
  metaKTool: '#17142A',
  metaKNeed: '#3B5BDB',
  metaKCluster: '#9C44C9',
  metaKTier: '#4A2CF0',
  metaKNote: '#B84D72',
  metaShadow: '#080614',
  // meta prototype: grey stand-ins
  metaStandIn: '#6E6E76',
  metaStandInLit: '#3A3A42',
  metaStandInDim: '#A6A6AE',
  metaStandInLine: '#7A7A82',
  metaStandInVoid: '#B0B0B8',
  metaStandInTag: '#5E5E66',
  metaStandInLight: '#FFFFFF',
  metaStandInGround: '#606066',
  // meta prototype: the SVG fallback radial, kept as is
  metaFallbackPlate: '#1A1730',
  metaFallbackPlateAlt: '#1E1A36',
  metaFallbackLine: '#2B2746',
  metaFallbackTool: '#F4F1FF',
  metaFallbackNeed: '#6E8DFF',
};

export type PaletteName = keyof typeof dark;
export const PALETTE: Readonly<Record<'light' | 'dark', Readonly<Record<PaletteName, string>>>> = { dark, light };
