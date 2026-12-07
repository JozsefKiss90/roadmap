import { defineOverlay } from '../define.ts';

/**
 * L8.5 controls: the panel controls, restyled in ticket 15. Approved by the owner at v1, 2026-12-04 (ticket 19).
 * v2 (in review): the cyberspace redesign's M07 instrument look (redesign spec D11, D14); its numbers are in src/look/assets/.
 * v3 (in review): ticket 39, the direction frame's HUD (spec revision 3, D12): the D6 hud.* roles, ice glass and mono; its numbers are in src/look/assets/.
 * v4 (in review): the owner's request of 2026-12-07: Dim and Hide are one toggle (the Catalogued label is gone), and a Titles
 * toggle shows or hides the tier titles in the galaxy (`titles=off` in the fragment). Approved at v3.
 */
export const meta = defineOverlay({ id: 'l8-controls', version: 'v4', status: 'in review', approvedVersion: 'v3' });
