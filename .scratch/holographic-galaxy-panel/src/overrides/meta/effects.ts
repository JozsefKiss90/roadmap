/**
 * Override of src/meta/effects.ts: today's effects, with the mock-up's frame hook in front of every
 * render. The hook (../../patch.ts) advances the shared pulse and applies the moves that are material
 * settings rather than look numbers (blending, the pulse on a uniform).
 */
import { createEffects as createToday } from '@proto/meta/effects.ts';
import { framePatch } from '../../patch.ts';

export { tierFromFragment, effectApproved } from '@proto/meta/effects.ts';
export type { TierSource } from '@proto/meta/effects.ts';

type Options = Parameters<typeof createToday>[0];

export function createEffects(options: Options) {
  const today = createToday(options);
  const patch = framePatch(options);
  const render = (dt: number) => { patch(); today.render(dt); };
  // a proxy, not a spread: `tier` is a getter and must stay live
  return new Proxy(today, { get: (target, key, receiver) => (key === 'render' ? render : Reflect.get(target, key, receiver)) });
}

export type Effects = ReturnType<typeof createEffects>;
