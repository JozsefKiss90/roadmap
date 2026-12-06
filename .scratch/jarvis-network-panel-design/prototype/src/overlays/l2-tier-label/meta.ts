import { defineOverlay } from '../define.ts';

/**
 * L2.4 tier-label: the numeral and name on each tier wedge, restyled in ticket 15. Approved by the owner at v1, 2026-12-04 (ticket 19).
 * v2 (in review): the cyberspace redesign's M07 instrument look (redesign spec D11, D14); its numbers are in src/look/assets/.
 * v3 (in review): ticket 39, the direction frame's HUD (spec revision 3, D12): the D6 hud.* roles, ice glass and mono; its numbers are in src/look/assets/.
 */
export const meta = defineOverlay({ id: 'l2-tier-label', version: 'v3', status: 'in review', approvedVersion: 'v1' });
