/**
 * THROWAWAY (spec revision 2, stage S0): the HUD of the direction frame, the one composed still of
 * the panel in the new language that the owner judges before any asset is reworked. Its colours
 * are the palette's D6 roles since S1 (ticket 32, spec revision 3): src/direction-s0/drawings.ts
 * reads them from palette.ts too, so nothing here names a colour. Read only by the test-only
 * fragment `#direction=s0`.
 */
import { SCENE_THEME } from './levels.ts';
import { PALETTE } from './palette.ts';

const P = PALETTE[SCENE_THEME];

/** The HUD in the ice language (D12): the in-panel overlays' colour roles and frame numbers, overridden. */
export const S0_HUD_CSS = `
html.direction-s0 [data-theme],html.direction-s0[data-theme],html.direction-s0 .hud,html.direction-s0 .g-labels{
  --hud-glass:${P.hudIceGlass};--hud-edge:${P.hudIceEdge};--hud-neon:${P.hudIceNeon};
  --hud-text:${P.hudIceText};--hud-mute:${P.hudIceMute};--hud-code:${P.hudIceMute};
  --hud-word:${P.hudIceText};--hud-glow:${P.hudIceEdge};--hud-value:${P.hudIceText};
  --chip-rim-alpha:45%;--ctl-rim-alpha:45%;--chip-glass-alpha:88%;--ctl-glass-alpha:88%;
  --chip-bracket-arm:0px;--ctl-bracket-arm:0px;--chip-corner-clip:6px;--ctl-corner-clip:6px;
}
.direction-s0 .g-label{box-shadow:inset 2px 0 0 var(--hud-edge);}
.direction-s0 .g-label .num{font-family:var(--mono);font-style:normal;font-weight:700;}
.direction-s0 .g-word,.direction-s0 .g-word *{font-family:var(--mono);text-shadow:none;letter-spacing:.12em;}
`;
