/**
 * Override of src/meta/effects.ts: today's effects, with the mock-up's frame hook in front of every
 * render. The hook (../../patch.ts) advances the shared pulse and applies the moves that are material
 * settings rather than look numbers (blending, the pulse on a uniform). The scene theme the panel hands
 * the effects (L9.7) also paints the materials the mock-up adds (../../scene-paint.ts).
 */
import { createEffects as createToday } from '@proto/meta/effects.ts';
import { framePatch } from '../../patch.ts';
import { setSceneTheme } from '../../scene-paint.ts';
import { ghostApply } from '@holo/ghost.ts';

export { tierFromFragment, effectApproved } from '@proto/meta/effects.ts';
export type { TierSource } from '@proto/meta/effects.ts';

type Options = Parameters<typeof createToday>[0];

export function createEffects(options: Options) {
  const today = createToday(options);
  const patch = framePatch(options);
  setSceneTheme(options.look.sceneTheme);
  // ghost mode (../../ghost.ts) puts its camera back over whatever the panel's tick did to it
  const render = (dt: number) => { ghostApply(options.camera); patch(); today.render(dt); };
  const paint: typeof today.setSceneTheme = (theme) => { setSceneTheme(theme); today.setSceneTheme(theme); };
  // a proxy, not a spread: `tier` is a getter and must stay live
  return new Proxy(today, {
    get: (target, key, receiver) => (key === 'render' ? render : key === 'setSceneTheme' ? paint : Reflect.get(target, key, receiver)),
  });
}

export type Effects = ReturnType<typeof createEffects>;
