/**
 * outline: the ring round the hovered cube and the outline of a cell. A line round a rectangle that
 * lies flat, drawn over the cubes in Signal Mint, with its width and its gap in screen pixels. The
 * shader works in sRGB and writes it out as it is.
 */
import { ShaderMaterial, Vector2, Vector3 } from 'three';
import { TOKENS, rgb } from './spec';

const vec = (hex: string): Vector3 => new Vector3(...rgb(hex));

const OUTLINE_VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// A line round a rectangle that lies flat, with its width and its gap from the rectangle in screen pixels.
const OUTLINE_FRAGMENT = /* glsl */ `
  uniform vec3 uColour;
  // The rectangle's share of the quad, along each axis.
  uniform vec2 uShare;
  uniform float uWidthPx;
  uniform float uGapPx;
  uniform float uPixelRatio;
  varying vec2 vAt;
  void main() {
    vec2 unit = vec2(length(vec2(dFdx(vAt.x), dFdy(vAt.x))), length(vec2(dFdx(vAt.y), dFdy(vAt.y))));
    vec2 beyond = (abs(vAt) - uShare) / unit;
    float outside = max(beyond.x, beyond.y);
    float from = uGapPx * uPixelRatio;
    float line = clamp(outside - from + 0.5, 0.0, 1.0) * clamp(from + uWidthPx * uPixelRatio - outside + 0.5, 0.0, 1.0);
    if (line < 0.004) discard;
    gl_FragColor = vec4(uColour, line);
  }
`;

/** The material of a hover ring or of a cell's outline: drawn over the marks, in Signal Mint. */
export function outlineMaterial(widthPx: number, gapPx: number): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: OUTLINE_VERTEX,
    fragmentShader: OUTLINE_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uColour: { value: vec(TOKENS.accent) },
      uShare: { value: new Vector2(1, 1) },
      uWidthPx: { value: widthPx },
      uGapPx: { value: gapPx },
      uPixelRatio: { value: 1 },
    },
  });
}
