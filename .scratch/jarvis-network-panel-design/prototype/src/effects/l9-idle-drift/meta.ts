import { defineEffect } from '../define.ts';

/** L9.5 idle-drift: after 20 s untouched the disc turns about 0.5°/s, and stops on any input (src/meta/motion.ts). Reduced motion: off. */
export const meta = defineEffect({ id: 'l9-idle-drift', version: 'v1', status: 'in review', approvedVersion: null });
