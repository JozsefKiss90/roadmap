/**
 * Override of src/meta/panel.ts: today's panel, with ghost mode (../../ghost.ts) installed on it.
 * Everything else is today's module, re-exported.
 */
import { createPanel as createToday } from '@proto/meta/panel.ts';
import { installGhost } from '@holo/ghost.ts';

export * from '@proto/meta/panel.ts';

export function createPanel(...args: Parameters<typeof createToday>): ReturnType<typeof createToday> {
  const panel = createToday(...args);
  if (panel) installGhost(args[0], panel);
  return panel;
}
