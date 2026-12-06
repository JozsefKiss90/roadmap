/**
 * Colour science for the look's own rules (spec D4, D7, D12): sRGB hex to linear RGB, relative
 * luminance Y, OKLab and OKLCH, and CIE L* (from lab.ts). Plain numbers, no dependency, so Node
 * tests it and a page can use it.
 *
 * OKLab is Björn Ottosson's (2020): the matrices below are the published ones, for linear sRGB
 * with a D65 white. OKLCH is its polar form: L the lightness (0 black to 1 white), C the chroma,
 * h the hue in degrees (0 to 360).
 */
import { lab } from './lab.ts';

export type Rgb = readonly [number, number, number];
export interface Oklch {
  /** Lightness, 0 (black) to 1 (white). */
  L: number;
  /** Chroma, 0 (grey) upward; about 0.32 at the most saturated sRGB colour. */
  C: number;
  /** Hue in degrees, 0 to 360. Meaningless when C is near 0. */
  h: number;
}

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** A six-digit hex colour as gamma-encoded sRGB, each channel 0 to 1. Throws on anything else. */
export function hexToSrgb(hex: string): Rgb {
  if (!HEX.test(hex)) throw new Error(`"${hex}" is not a six-digit hex colour.`);
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** The sRGB transfer function, undone: a gamma-encoded channel to linear light. */
export const srgbToLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** The sRGB transfer function: a linear-light channel to its gamma-encoded value. */
export const linearToSrgb = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** A six-digit hex colour as linear-light RGB (sRGB primaries, D65), each channel 0 to 1. */
export function hexToLinear(hex: string): Rgb {
  const [r, g, b] = hexToSrgb(hex);
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

/** Relative luminance Y (0 black to 1 white): the light a colour gives off, weighted as the eye's daylight response. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** CIE L* (0 to 100), the lightness of CIE L*a*b* (lab.ts). */
export const cieLightness = (hex: string): number => lab(hex)[0];

/** Linear-light sRGB to OKLab [L, a, b]. */
export function linearToOklab([r, g, b]: Rgb): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab [L, a, b] to linear-light sRGB. A channel outside 0 to 1 means the colour is outside the sRGB gamut. */
export function oklabToLinear([L, a, b]: readonly [number, number, number]): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** A hex colour in OKLab: [L, a, b]. */
export const oklab = (hex: string): [number, number, number] => linearToOklab(hexToLinear(hex));

/** OKLab lightness L (0 to 1) of a hex colour: the L of the D12 luminance index (report.ts). */
export const oklabLightness = (hex: string): number => oklab(hex)[0];

/** A hex colour in OKLCH: lightness, chroma, and hue in degrees. */
export function oklch(hex: string): Oklch {
  const [L, a, b] = oklab(hex);
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return { L, C: Math.hypot(a, b), h: h < 0 ? h + 360 : h };
}

/** OKLCH to linear-light sRGB (unclipped: a channel outside 0 to 1 is out of gamut). */
export function oklchToLinear({ L, C, h }: Oklch): [number, number, number] {
  const t = (h * Math.PI) / 180;
  return oklabToLinear([L, C * Math.cos(t), C * Math.sin(t)]);
}

/** Whether an OKLCH colour lies inside the sRGB gamut: every linear channel within 0 to 1, give or take `slack`. */
export function inGamut(lch: Oklch, slack = 0): boolean {
  return oklchToLinear(lch).every((c) => c >= -slack && c <= 1 + slack);
}

/**
 * An OKLCH colour as the nearest six-digit hex. Throws when the colour is outside the sRGB gamut by
 * more than half an 8-bit step, so nothing is ever clipped to a different hue without a word.
 */
export function oklchToHex(lch: Oklch): string {
  if (!inGamut(lch, 0.5 / 255)) throw new Error(`oklch(${lch.L.toFixed(4)} ${lch.C.toFixed(4)} ${lch.h.toFixed(2)}) is outside the sRGB gamut.`);
  const channels = oklchToLinear(lch).map((c) => Math.round(linearToSrgb(Math.min(1, Math.max(0, c))) * 255));
  return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** The angle between two hues, in degrees: 0 to 180. */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** CIE L* of an OKLCH colour, from its (unclipped) relative luminance. */
function cieLightnessOf(lch: Oklch): number {
  const [r, g, b] = oklchToLinear(lch);
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 116 * (y > 216 / 24389 ? Math.cbrt(y) : ((24389 / 27) * y) / 116 + 16 / 116) - 16;
}

export interface Lighter {
  /** The derived colour, as the nearest six-digit hex. */
  hex: string;
  /** The derived colour before rounding to 8 bits. */
  lch: Oklch;
  /** The CIE L* rise it reached (the rise asked for, or less when the gamut stopped it). */
  lift: number;
  /** True when sRGB holds no colour at this hue and chroma with the whole rise asked for. */
  clamped: boolean;
}

/**
 * The look's rule for a gem's edge colour (spec D4, D7): the OKLCH hue and chroma of `hex`, with
 * CIE L* raised by `lift`. Where sRGB holds no such colour, lightness stops at the lightest value
 * the gamut holds at that hue and chroma, and `clamped` says so: hue and chroma are never traded
 * for lightness, so the edge stays the face's own colour, only lighter.
 */
export function lighterAtHue(hex: string, lift: number): Lighter {
  const face = oklch(hex);
  const from = cieLightnessOf(face);
  // every search below is a bisection on OKLab lightness: CIE L* rises with it at a fixed hue and chroma
  const SLACK = 1e-6;
  let lo = face.L, hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (cieLightnessOf({ ...face, L: mid }) < from + lift) lo = mid;
    else hi = mid;
  }
  let L = (lo + hi) / 2;
  const clamped = !inGamut({ ...face, L }, SLACK);
  if (clamped) {
    lo = face.L;
    hi = L;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut({ ...face, L: mid }, SLACK)) lo = mid;
      else hi = mid;
    }
    L = lo;
  }
  const lch = { ...face, L };
  return { hex: oklchToHex(lch), lch, lift: cieLightnessOf(lch) - from, clamped };
}

/** A hex colour as the browser's computed-style string, `rgb(r, g, b)`: for checks that compare against getComputedStyle. */
export function cssRgb(hex: string): string {
  return `rgb(${hexToSrgb(hex).map((v) => Math.round(v * 255)).join(', ')})`;
}
