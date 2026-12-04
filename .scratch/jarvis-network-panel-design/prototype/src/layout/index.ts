// Layout maths for the Galaxy Centre and Network Panel: pure functions, no three.js, no DOM.
//
// Conventions: angle `a` in radians, 0 at world −z, growing clockwise seen from above (towards +x).
// Radius `r` in layout units (disc 0..470); world = layout × S (0.01); y up, the stone's top at y = 0.
export * from './existing.ts'; // the existing tier, wedge and cluster layout, unchanged
export * from './spread.ts';   // the y-spread of crowded stars, needs and free notes
export * from './rings.ts';    // cartouches, sigil ring and the reserved centre, all on y = 0
export { roman } from './roman.ts';
