/**
 * L9.2 scanline-grade: the synthwave arcade finish, barely perceptible. One full-screen effect does
 * three things to the finished image:
 *
 * - very light scanlines: every `period` device pixels a line `scan` darker at its middle;
 * - a chromatic edge fringe: red and blue pulled apart along the radius, zero at the centre and
 *   growing with the square of the distance, so only the panel's edges fringe;
 * - a vignette that darkens the corners by at most `vignette`.
 *
 * It has no time term: nothing in it moves or flickers, so it is the same under reduced motion
 * (the spec's flicker rule) and a still panel stays still. No colour is named here: the grade only
 * scales and shifts the colours the scene drew. No React, no DOM.
 */
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import gradeLook from '../../look/assets/l9-scanline-grade.ts';
import { valueOf } from '../../look/param.ts';

/** How strong the grade is. "Barely perceptible": a few per cent at most. The numbers are the redesign's (spec D13), from src/look/assets/l9-scanline-grade.ts. */
export const GRADE = {
  /** Scanline darkening at the middle of a line (0 to 1). */
  scan: valueOf(gradeLook.params.scan),
  /** Device pixels from one scanline to the next. */
  period: gradeLook.params.period.value,
  /** The fringe's channel offset at the corners, in UV units. */
  fringe: valueOf(gradeLook.params.fringe),
  /** How much the corners darken (0 to 1). */
  vignette: valueOf(gradeLook.params.vignette),
} as const;

const fragment = /* glsl */ `
uniform float uScan;
uniform float uPeriod;
uniform float uFringe;
uniform float uVignette;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 d = uv - 0.5;
  float r2 = dot(d, d) * 2.0;                       // 0 at the centre, 1 at the corners
  vec2 shift = d * uFringe * r2 * 2.0;
  vec4 red = texture2D(inputBuffer, uv + shift);
  vec4 blue = texture2D(inputBuffer, uv - shift);
  vec3 c = vec3(red.r, inputColor.g, blue.b);
  float line = 0.5 + 0.5 * cos(6.2831853 * (uv.y * resolution.y) / uPeriod);
  c *= 1.0 - uScan * line;
  c *= 1.0 - uVignette * smoothstep(0.25, 1.0, r2);
  outputColor = vec4(c, max(inputColor.a, max(red.a, blue.a)));
}
`;

export class ScanlineGradeEffect extends Effect {
  constructor() {
    super('ScanlineGradeEffect', fragment, {
      attributes: EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uScan', new THREE.Uniform(GRADE.scan)],
        ['uPeriod', new THREE.Uniform(GRADE.period)],
        ['uFringe', new THREE.Uniform(GRADE.fringe)],
        ['uVignette', new THREE.Uniform(GRADE.vignette)],
      ]),
    });
  }

  /** The grade's settings as drawn now (numbers only), for the test hook. */
  settings(): Record<string, number> {
    return Object.fromEntries([...this.uniforms].map(([k, u]) => [k, u.value as number]));
  }
}
