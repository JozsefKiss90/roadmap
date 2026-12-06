/**
 * The vector line moved to the look as `look.lines` (src/look/lines.ts, ticket 32, spec revision 3
 * D3). This file re-exports it so older imports keep working; new code reads `look.lines`.
 */
export { createVectorLine, LINE_FLOOR_PX } from '../../look/lines.ts';
export type { SegmentStyle, VectorLine, VectorLineOptions } from '../../look/lines.ts';
