/**
 * turn: the page laid on its side. The stack is long and low and the camera looks at it askew, so
 * an upright window has no good picture of it. A small window that stands upright therefore gets
 * the page of the window lying down, turned a quarter to the right: its top lies at the window's
 * right edge, and a phone turned to it shows it level. Everything on the page is then laid out for
 * the lying window and never learns of the turn; only what reads a pointer's place in the real
 * window is told, here.
 */
import type { WindowSize } from '../../../src/page-layout';
import { constants } from './stage';

let turned = false;

/** Whether the page lies on its side. */
export const isTurned = (): boolean => turned;

/** The window the page is laid out for: the real one, or the real one lying down. */
export function laidWindow(): WindowSize {
  const real = { width: window.innerWidth, height: window.innerHeight };
  turned = real.height > real.width && real.width < constants.narrowBelowPx;
  return turned ? { width: real.height, height: real.width } : real;
}

/** Hangs the page's root in the real window: as it is, or turned a quarter about the window's top right corner. */
export function hang(root: HTMLElement, size: WindowSize): void {
  document.documentElement.toggleAttribute('data-turned', turned);
  if (!turned) {
    root.removeAttribute('style');
    return;
  }
  Object.assign(root.style, {
    position: 'fixed',
    left: `${size.height}px`,
    top: '0',
    width: `${size.width}px`,
    height: `${size.height}px`,
    transformOrigin: '0 0',
    transform: 'rotate(90deg)',
  });
}

/**
 * The orbit controls read how far a pointer has gone from its place in the real window. On a turned
 * page each pointer event is given its place on the page instead, before the controls hear of it.
 */
const PLACES = ['clientX', 'pageX', 'clientY', 'pageY'] as const;
function onPointer(event: PointerEvent): void {
  if (!turned) return;
  const across = event.clientY;
  const down = window.innerWidth - event.clientX;
  for (const place of PLACES) Object.defineProperty(event, place, { value: place.endsWith('X') ? across : down, configurable: true });
}
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, onPointer, { capture: true });
