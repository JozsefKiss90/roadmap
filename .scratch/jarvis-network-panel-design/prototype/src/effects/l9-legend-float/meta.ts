import { defineEffect } from '../define.ts';

/**
 * L9.6 legend-float (the owner's request of 2026-12-07: "Give all the selectable elements in the legend
 * slight vertical floating movement. Each group of symbols should move synchronised but differently
 * relative to the other groups"): tools with their marks, needs, clusters with their brackets, and
 * notes each bob up and down a few pixels on their own period and phase (src/meta/motion.ts). The
 * rings, spokes, plates and centre hold still. Reduced motion: off. Approved by the owner with layout v3 (2026-12-07).
 */
// v1 approved by the owner, 2026-12-07, released in layout v3
export const meta = defineEffect({ id: 'l9-legend-float', version: 'v1', status: 'approved', approvedVersion: 'v1' });
