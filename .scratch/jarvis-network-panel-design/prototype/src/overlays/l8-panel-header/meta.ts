import { defineOverlay } from '../define.ts';

/**
 * L8.8 panel-header: the panel header, restyled in ticket 15. Approved by the owner at v1, 2026-12-04 (ticket 19).
 * v2 (in review): ticket 39, ruling R4: colours only, structure and counts unchanged. The dark page theme takes
 * the HUD's ice glass and edge (src/meta/theme.ts HEADER_ROLES); the light page theme keeps the page's roles.
 */
export const meta = defineOverlay({ id: 'l8-panel-header', version: 'v2', status: 'in review', approvedVersion: 'v1' });
