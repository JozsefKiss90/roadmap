/**
 * The scene-theme rule (spec D11, owner decision O5), in plain Node: whatever theme the page asks
 * the meta prototype's composition for, every factory and stand-in is handed the look's scene
 * theme, and reads every colour in it. Measured by a look that records which theme each colour was
 * asked for in; the same rule in the built pages is scripts/check-meta-08.mjs (the orbits) and
 * the look reports' colours on the meta page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SharedLook, Theme } from '../contract.ts';
import mock from '../data/mock.json' with { type: 'json' };
import { COMPOSITION, composeScene } from '../meta/compose.ts';
import { metaContext } from '../meta/context.ts';
import type { MetaData } from '../meta/context.ts';
import { look } from './index.ts';

const ctx = metaContext(mock as unknown as MetaData);
/** Every code and carried code of the composition: the test-only approval that draws each by its real factory. */
const ALL = COMPOSITION.flatMap((entry) => [entry.code, ...(entry.carries ?? [])]);

/** The look, counting the colours read per theme; `sceneTheme` as given. */
function recording(sceneTheme: Theme): { look: SharedLook; asked: Record<Theme, number> } {
  const asked: Record<Theme, number> = { dark: 0, light: 0 };
  const colour: SharedLook['colour'] = (theme, name) => {
    asked[theme] += 1;
    return look.colour(theme, name);
  };
  return { look: { ...look, sceneTheme, colour }, asked };
}

test('the composition builds every part in the scene theme, in the light page theme as in the dark', () => {
  for (const page of ['dark', 'light'] as const) {
    const seen = recording(look.sceneTheme);
    const parts = composeScene(ctx, seen.look, { theme: page });
    assert.equal(parts.length, COMPOSITION.length);
    // How many colours the default composition reads depends on how many assets are in review (drawn
    // as stand-ins); the count is held on the real factories in the last test.
    assert.ok(seen.asked.dark > 0, `${page} page: ${seen.asked.dark} colours read in the dark theme`);
    assert.equal(seen.asked.light, 0, `${page} page: no colour is read in the light theme`);
    for (const part of parts) part.handle.dispose();
  }
});

test('it is the look\'s one rule that decides: a look whose scene theme is light builds a light scene on a dark page', () => {
  const seen = recording('light');
  const parts = composeScene(ctx, seen.look, { theme: 'dark', approve: ALL });
  assert.ok(seen.asked.light > 100, `${seen.asked.light} colours read in the light theme`);
  assert.equal(seen.asked.dark, 0);
  for (const part of parts) part.handle.dispose();
});

test('the same holds with every asset drawn by its real factory (the test-only approval)', () => {
  const seen = recording(look.sceneTheme);
  const parts = composeScene(ctx, seen.look, { theme: 'light', approve: ALL });
  assert.ok(parts.every((part) => part.mode === 'real'));
  assert.ok(seen.asked.dark > 100, `${seen.asked.dark} colours read in the dark theme`);
  assert.equal(seen.asked.light, 0);
  for (const part of parts) part.handle.dispose();
});
