/** L2.1 tier-plate v2 (ticket 19, the owner's call): no surface, only a gold outline; still the tier's pick target. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { look } from '../../look/index.ts';
import { meta } from './meta.ts';
import { plateLook, WASH_MAX } from './states.ts';
import type { AssetState } from '../../contract.ts';

test('every plate is transparent and writes no depth, so nothing behind it is hidden', () => {
  const handle = meta.factory(meta.props, look);
  const materials: THREE.ShaderMaterial[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) materials.push((o as THREE.Mesh).material as THREE.ShaderMaterial); });
  assert.equal(materials.length, 9);
  for (const m of materials) {
    assert.equal(m.transparent, true, m.name);
    assert.equal(m.depthWrite, false, m.name);
  }
  assert.deepEqual((handle.group.userData.probe as () => { surface: unknown })().surface, { transparent: true, depthWrite: false });
  handle.dispose();
});

test('the outline is gold (papyrus-gold on the notes wedge), brightening toward the hot gold, in both themes', () => {
  const handle = meta.factory(meta.props, look);
  for (const theme of ['dark', 'light'] as const) {
    handle.setTheme?.(theme);
    handle.group.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
      const notes = o.userData.id === 'notes';
      assert.equal(u.uEdge!.value.getHexString(), look.colour(theme, notes ? 'tierGoldNotes' : 'tierGoldEdge').getHexString(), `${theme} ${o.name}`);
      assert.equal(u.uHot!.value.getHexString(), look.colour(theme, 'tierGoldHot').getHexString(), `${theme} ${o.name}`);
    });
  }
  handle.dispose();
});

test('the plates stay pick targets: eight tier meshes, each naming its tier', () => {
  const handle = meta.factory(meta.props, look);
  assert.deepEqual(handle.pick?.map((m) => m.userData.id), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']);
  handle.dispose();
});

// v3 (changed by the owner, 2026-12-04, ticket 19): fully transparent at rest, gold only when active or selected
type Shown = Record<string, { outline: number; wash: number }>;
const shownAfter = (state: Partial<AssetState>, rest?: 'hidden' | 'active') => {
  const handle = meta.factory({ ...meta.props, ...(rest ? { rest } : {}) }, look);
  handle.update(1 / 60, { reduced: true, tier: 'high', ...state });
  const probe = (handle.group.userData.probe as () => { shown: Shown; rest: string })();
  const meshes: THREE.Mesh[] = [];
  handle.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const uniforms = Object.fromEntries(meshes.map((m) => [m.userData.id, (m.material as THREE.ShaderMaterial).uniforms]));
  handle.dispose();
  return { shown: probe.shown, rest: probe.rest, uniforms, visible: meshes.every((m) => m.visible) };
};

test('at rest every plate draws nothing, no outline and no wash, yet stays a visible pick target', () => {
  const { shown, rest, uniforms, visible } = shownAfter({});
  assert.equal(rest, 'hidden');
  assert.equal(Object.keys(shown).length, 9);
  for (const [id, s] of Object.entries(shown)) {
    assert.deepEqual(s, { outline: 0, wash: 0 }, id);
    assert.equal(uniforms[id]!.uShow!.value, 0, id);
    assert.equal(uniforms[id]!.uWash!.value, 0, id);
  }
  assert.equal(visible, true, 'the meshes stay in the scene for the raycaster');
});

test('hovered or focused, the wedge turns gold: its outline, and a wash that never hides the stars', () => {
  const hover = shownAfter({ hover: 'T3' }).shown;
  const focus = shownAfter({ focus: 'T3' }).shown;
  // The cyberspace redesign, owner decision O3 (spec D19, taken provisionally): the lit wash is removed,
  // so the wash is 0 hovered and focused (v3 pinned wash > 0 here); the outline assertions are kept.
  assert.ok(hover.T3!.outline > 0.5 && hover.T3!.wash === 0, JSON.stringify(hover.T3));
  assert.ok(focus.T3!.outline === 1 && focus.T3!.wash === 0, JSON.stringify(focus.T3));
  for (const s of [hover.T3!, focus.T3!]) assert.ok(s.wash <= WASH_MAX && WASH_MAX < 0.15, `wash ${s.wash}`);
  assert.deepEqual(hover.T2, { outline: 0, wash: 0 }, 'the other wedges stay invisible');
});

test('dimmed wedges (another tier focused) stay invisible', () => {
  const { shown } = shownAfter({ focus: 'T6' });
  for (const [id, s] of Object.entries(shown)) if (id !== 'T6') assert.deepEqual(s, { outline: 0, wash: 0 }, id);
});

test('rest "active" (the legend\'s tier icon) shows the active look at rest, and fades but stays when dimmed', () => {
  const idle = shownAfter({}, 'active').shown;
  const dimmed = shownAfter({ isolate: 'tool' }, 'active').shown;
  // O3 (spec D19): no wash on the icon's plate either (v3 pinned wash > 0 here)
  assert.ok(idle.T3!.outline > 0.5 && idle.T3!.wash === 0);
  assert.ok(dimmed.T3!.outline > 0 && dimmed.T3!.outline < idle.T3!.outline);
  assert.deepEqual(plateLook({ hover: 0, focus: 0, dim: 0 }, 'active'), plateLook({ hover: 1, focus: 0, dim: 0 }, 'hidden'), 'its rest is the hover look');
});
