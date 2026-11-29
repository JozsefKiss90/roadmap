/**
 * SVG motion for drawings that mark their parts with data-draw (a path that draws in), data-grow-down (a bar
 * that grows down from its top edge) or data-count (a value that counts up to the value the still shows).
 * The still is the drawing as its source holds it; motion only starts from nothing and ends there.
 */

/** A piece of motion: when it ends, and how to stop it and leave the still. */
export type Motion = { finished: Promise<unknown>; cancel: () => void };

const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

/** Counts a value's text up from zero, keeping its sign, unit and thousands separators. */
function countUp(element: SVGElement | HTMLElement, delay: number): Motion {
  const still = element.textContent ?? '';
  const match = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s.exec(still);
  if (!match) return { finished: Promise.resolve(), cancel: () => undefined };
  const [, before = '', number = '', after = ''] = match;
  const target = Number(number.replace(/,/g, ''));
  const grouped = number.includes(',');
  const show = (value: number) => {
    element.textContent = `${before}${grouped ? Math.round(value).toLocaleString('en-US') : Math.round(value)}${after}`;
  };
  const duration = 900;
  let frame = 0;
  let stopped = false;
  show(0);
  const finished = new Promise<void>((resolve) => {
    const start = performance.now() + delay;
    const tick = (now: number) => {
      if (stopped) return resolve();
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      show(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
      else {
        element.textContent = still;
        resolve();
      }
    };
    frame = requestAnimationFrame(tick);
  });
  return {
    finished,
    cancel: () => {
      stopped = true;
      cancelAnimationFrame(frame);
      element.textContent = still;
    },
  };
}

/** Plays every marked part of a drawing. */
export function playMotion(drawing: HTMLElement): Motion[] {
  const paths = [...drawing.querySelectorAll<SVGGeometryElement>('[data-draw]')].map((path, i): Motion => {
    const length = Math.ceil(path.getTotalLength());
    path.style.strokeDasharray = `${length}`;
    const animation = path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: 800, delay: i * 90, easing: EASE, fill: 'backwards' });
    void animation.finished.then(() => path.style.removeProperty('stroke-dasharray'), () => undefined);
    return {
      finished: animation.finished,
      cancel: () => {
        animation.cancel();
        path.style.removeProperty('stroke-dasharray');
      },
    };
  });
  const bars = [...drawing.querySelectorAll<SVGElement>('[data-grow-down]')].map((bar, i): Motion => {
    bar.style.transformBox = 'fill-box';
    bar.style.transformOrigin = '50% 0';
    const animation = bar.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 900, delay: 300 + i * 120, easing: EASE, fill: 'backwards' });
    return { finished: animation.finished, cancel: () => animation.cancel() };
  });
  const values = [...drawing.querySelectorAll<SVGElement>('[data-count]')].map((value, i) => countUp(value, 300 + i * 120));
  return [...paths, ...bars, ...values];
}
