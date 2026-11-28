/**
 * tiles: a capture larger than the browser can draw at once. With `window=1920x1080` in the fragment
 * the page lays itself out for that window whatever the real one is, and with `tile=960,540` it shows
 * the part of that layout whose top left corner is there. The capture script takes the parts at two
 * device pixels to one and joins them, so no canvas is ever larger than the real window.
 *
 * Both are read once, when the page opens. Without them the page is its window, as a partner sees it.
 */
import type { WindowSize } from '../../../src/page-layout';

const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
const asked = /^(\d+)x(\d+)$/.exec(params.get('window') ?? '');
const corner = /^(\d+),(\d+)$/.exec(params.get('tile') ?? '');

/** The window the page is laid out for, where the fragment names one. */
export const askedWindow: WindowSize | null = asked ? { width: Number(asked[1]), height: Number(asked[2]) } : null;

/** The top left corner of the part the real window shows, in CSS pixels of the asked window. */
export const tileCorner = { x: asked && corner ? Number(corner[1]) : 0, y: asked && corner ? Number(corner[2]) : 0 };
