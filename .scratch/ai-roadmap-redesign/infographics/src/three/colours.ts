/**
 * The named tokens as three.js colours. A 3D drawing writes no colour value: it reads the custom properties
 * diagrams/tokens.css puts on the document (the identity's values, with the page's act as its accent), so a change of
 * identity recolours the 3D pages as it does every other page.
 */
import { Color, SRGBColorSpace } from 'three';

/** A token's value as sRGB channels in 0..1. The tokens a 3D drawing uses are opaque hex colours. */
function channels(token: string): [number, number, number] {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value)?.[1];
  if (!hex) throw new Error(`The token --${token} is not an opaque hex colour ("${value}"); a 3D drawing cannot read it.`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

/**
 * A token, or `share` of one token over another, mixed in sRGB as CSS color-mix(in srgb, ...) mixes it, so a
 * 3D face matches the still's face of the same name.
 */
export function tokenColour(token: string, over?: { token: string; share: number }): Color {
  const base = channels(token);
  const mixed = over ? ((top) => base.map((value, i) => (top[i] ?? 0) * over.share + value * (1 - over.share)))(channels(over.token)) : base;
  return new Color().setRGB(mixed[0] ?? 0, mixed[1] ?? 0, mixed[2] ?? 0, SRGBColorSpace);
}
