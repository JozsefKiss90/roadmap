/**
 * The meta prototype's effects (ticket 17): the effect composer (L9.1 selective bloom, L9.2 scanline
 * grade) and the effects tier, high or low.
 *
 * - The composer runs only on the high tier, and only with an effect that is approved at its version
 *   (or named by a test build's approval override); otherwise the panel renders straight to the
 *   canvas, as before. Bloom reads only the bloom layer (look.layers.bloom): see LayerBloomEffect.
 * - The tier comes from the fragment, `#tier=high|low|auto`, and follows it when the fragment changes.
 *   With no tier in the fragment the page starts high and watches itself: `auto`. If the panel, while
 *   drawing every frame, takes longer than the fallback threshold per frame for most of 180 frames in
 *   a row, it drops to the low tier for the rest of the visit, which is how a weaker machine gets it.
 *   An explicit `tier=high` or `tier=low` is never overruled.
 * - The low tier turns the composer off (no bloom, no grade) and every asset gets `tier: 'low'` in
 *   its per-frame state, so each switches to its low-tier variant.
 *
 * The frame time is measured here too, as the interval between consecutive drawn frames while the
 * panel draws continuously, and as the time the frame's own work took.
 */
import { EffectComposer, EffectPass, RenderPass } from 'postprocessing';
import * as THREE from 'three';
import type { EffectsTier, SharedLook, Theme } from '../contract.ts';
import { LayerBloomEffect } from '../effects/l9-selective-bloom/effect.ts';
import { ScanlineGradeEffect } from '../effects/l9-scanline-grade/effect.ts';
import { resolveAsset } from '../registry.ts';

export type TierSource = 'fragment' | 'auto' | 'fallback';

/** The tier the fragment asks for, or null for auto. */
export function tierFromFragment(hash: string): EffectsTier | null {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('tier');
  return t === 'low' || t === 'high' ? t : null;
}

/** Whether an effect is on in this build: approved at its version, or named by the test override. */
export function effectApproved(code: string, approve: readonly string[]): boolean {
  const r = resolveAsset(code);
  if (approve.includes(r.id) || approve.includes(r.code)) return true;
  return r.status === 'approved' && r.version !== null && r.approvedVersion === r.version;
}

const SAMPLES = 240;
const FALLBACK_WINDOW = 180;

export function createEffects(options: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; look: SharedLook; approve: readonly string[] }) {
  const { renderer, scene, camera, look, approve } = options;
  const approved = { bloom: effectApproved('L9.1', approve), grade: effectApproved('L9.2', approve) };
  const asked = tierFromFragment(location.hash);
  let tier: EffectsTier = asked ?? look.defaults.tier;
  let source: TierSource = asked ? 'fragment' : 'auto';
  const received = new Map<string, EffectsTier>();
  const listeners = new Set<() => void>();

  // ---------- the composer, made on first use ----------
  let composer: EffectComposer | null = null, bloom: LayerBloomEffect | null = null, grade: ScanlineGradeEffect | null = null;
  const size = new THREE.Vector2(1, 1);
  function build() {
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: renderer.capabilities.isWebGL2 ? 4 : 0 });
    composer.addPass(new RenderPass(scene, camera));
    const list = [];
    if (approved.bloom) list.push((bloom = new LayerBloomEffect(scene, camera, look)));
    bloom?.setSceneTheme(look.sceneTheme);
    if (approved.grade) list.push((grade = new ScanlineGradeEffect()));
    composer.addPass(new EffectPass(camera, ...list));
    renderer.getSize(size);
    composer.setSize(size.x, size.y, false);
  }
  const composing = () => (approved.bloom && look.effects[tier].bloom) || (approved.grade && look.effects[tier].grade);

  // ---------- frame time ----------
  const intervals: number[] = [], work: number[] = [];
  let last = -1, slow = 0, seen = 0;
  /** What the automatic fallback measured when it dropped the tier, or null. */
  let fellBack: { slowFrames: number; window: number; intervalP50: number | null; thresholdMs: number } | null = null;
  const push = (list: number[], v: number) => { list.push(v); if (list.length > SAMPLES) list.shift(); };
  const pct = (list: number[], p: number) => {
    if (!list.length) return null;
    const s = [...list].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!;
  };

  function setTier(next: EffectsTier, why: TierSource) {
    source = why;
    if (next === tier) return;
    tier = next;
    intervals.length = 0; work.length = 0; last = -1; slow = 0; seen = 0;
    listeners.forEach((l) => l());
  }
  window.addEventListener('hashchange', () => {
    const t = tierFromFragment(location.hash);
    if (t) setTier(t, 'fragment');
  });

  return {
    get tier() { return tier; },
    /** Called when the tier changes (the panel draws a frame). */
    onChange(listener: () => void) { listeners.add(listener); },
    /** An asset was given the per-frame state with this tier. */
    received(code: string, t: EffectsTier) { received.set(code, t); },

    /** Draws the frame: through the composer on the high tier with an approved effect, else straight. */
    render(dt: number) {
      if (composing()) {
        if (!composer) build();
        composer!.render(dt);
      } else renderer.render(scene, camera);
    },

    /** L9.7: the scene's theme changed; the bloom lights the void, or tints the paper toward its colour. */
    setSceneTheme(theme: Theme) { bloom?.setSceneTheme(theme); },

    setSize(w: number, h: number) {
      size.set(w, h);
      composer?.setSize(w, h, false);
    },

    /**
     * One frame's timing: `start` when the frame began, `end` when it was drawn, `continuous` when
     * the frame before it asked for this one (only then is the gap between their starts a frame
     * interval). Feeds the measures and the automatic fallback.
     */
    sample(start: number, end: number, continuous: boolean) {
      push(work, end - start);
      if (continuous && last >= 0) {
        const gap = start - last;
        if (gap < 1000) { // a hidden tab pauses frames; such a gap says nothing about the machine
          push(intervals, gap);
          if (source === 'auto' && tier === 'high') {
            seen += 1;
            if (gap > look.effects.high.fallbackMs) slow += 1;
            if (seen >= FALLBACK_WINDOW) {
              if (slow > FALLBACK_WINDOW / 2) {
                fellBack = { slowFrames: slow, window: FALLBACK_WINDOW, intervalP50: pct(intervals, 50), thresholdMs: look.effects.high.fallbackMs };
                setTier('low', 'fallback');
              }
              seen = 0; slow = 0;
            }
          }
        }
      }
      last = start;
    },

    /** Read-only measures for the test hook. */
    probe(parts: readonly { record: { code: string }; handle: { group: THREE.Object3D } }[]) {
      const members = bloom?.members() ?? [];
      const codeOf = (o: THREE.Object3D) => parts.find((p) => { let hit = false; p.handle.group.traverse((c) => { hit ||= c === o; }); return hit; })?.record.code ?? null;
      return {
        tier,
        source,
        fellBack,
        budgetMs: look.effects[tier].frameMs,
        composer: composer && composing() ? { passes: composer.passes.map((p) => p.name), effects: composer.passes.flatMap((p) => ((p as { effects?: { name: string }[] }).effects ?? []).map((e) => e.name)) } : null,
        bloom: {
          approved: approved.bloom,
          on: !!bloom && composing() && look.effects[tier].bloom,
          layer: look.layers.bloom,
          /** `partial`: the object draws only its glowing part into the source (userData.bloomSource). */
          members: members.map((o) => ({ name: o.name, type: o.type, code: codeOf(o), partial: typeof o.userData.bloomSource === 'function', pass: (o.userData.pass as string | undefined) ?? null })),
          settings: bloom?.settings() ?? null,
          source: bloom ? { ...bloom.report, layerMaskOnly: bloom.report.mask === 1 << look.layers.bloom } : null,
        },
        grade: { approved: approved.grade, on: !!grade && composing() && look.effects[tier].grade, settings: grade?.settings() ?? null },
        received: Object.fromEntries(received),
        frames: {
          intervals: intervals.length, intervalP50: pct(intervals, 50), intervalP95: pct(intervals, 95),
          work: work.length, workP50: pct(work, 50), workP95: pct(work, 95),
        },
      };
    },
  };
}

export type Effects = ReturnType<typeof createEffects>;
