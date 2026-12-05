/**
 * The asset prototype page, the same for every asset: the asset's group as a <primitive> inside
 * R3F, drei's orbit controls, and a post-processing composer (high tier only) with the selective
 * bloom of L9.1: only what is on the look's bloom layer blooms, so faint lines stay crisp. A HUD shows
 * the asset's approval status and offers the camera presets, the state stepper and the theme,
 * reduced-motion and effects-tier switches. Every switch writes the URL fragment, and the fragment
 * drives the page, so any view can be linked and captured.
 *
 * Ready signal: `html[data-ready="true"]` once the asset is mounted and two frames are drawn.
 * Test hook: `window.assetPage` (hook.ts).
 */
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from '@react-three/postprocessing';
import type { EffectComposer as Composer } from 'postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { WebGLRenderer } from 'three';
import * as THREE from 'three';
import { motionSignature } from '../contract.ts';
import type { AssetHandle, AssetProps } from '../contract.ts';
import { geometryFingerprint, materialFacts } from '../fingerprint.ts';
import { look } from '../look/index.ts';
import type { AssetRecord } from '../registry.ts';
import { LayerBloomEffect } from '../effects/l9-selective-bloom/effect.ts';
import { readFragment, writeFragment } from './fragment.ts';
import type { PageSettings } from './fragment.ts';
import type { AssetPageHook, MemoryCounts } from './hook.ts';
import { ReservedRadius } from './ReservedRadius.tsx';
import './page.css';

const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const memoryOf = (gl: WebGLRenderer): MemoryCounts => ({ geometries: gl.info.memory.geometries, textures: gl.info.memory.textures });
const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => (left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
    step(n);
  });
const setReady = (value: 'true' | 'false' | 'error') => (document.documentElement.dataset.ready = value);
const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Puts the look's palette on the page as CSS custom properties (--ui-ink, --stage, ...). */
function usePaletteVariables(theme: PageSettings['theme']) {
  useEffect(() => {
    const root = document.documentElement;
    for (const [name, hex] of Object.entries(look.palette[theme])) root.style.setProperty(`--${kebab(name)}`, hex);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }, [theme]);
}

const disposed = new WeakSet<AssetHandle>();
function retire(handle: AssetHandle) {
  if (disposed.has(handle)) return;
  disposed.add(handle);
  handle.group.removeFromParent();
  handle.dispose();
}

function Stage({ record, settings, composer }: { record: AssetRecord; settings: PageSettings; composer: React.RefObject<Composer | null> }) {
  const { gl, scene, camera } = useThree();
  const controls = useThree((state) => state.controls) as unknown as { target: THREE.Vector3; update(): void } | null;
  const preview = record.states.find((each) => each.name === settings.state) ?? record.states[0]!;
  const props = useMemo(() => ({ ...record.props, ...preview.props }) as AssetProps, [record, preview]);
  const [handle, setHandle] = useState<AssetHandle | null>(null);
  const live = useRef<{ handle: AssetHandle; props: AssetProps } | null>(null);
  const baseline = useRef<MemoryCounts | null>(null);
  const settingsNow = useRef(settings);
  settingsNow.current = settings;

  // The asset and its stage take the look's scene theme, whatever theme the page is in (spec D11,
  // owner decision O5); the HUD around the canvas still follows the page's theme switch.
  const sceneTheme = look.sceneTheme;

  // Build the asset (first after two frames of the empty stage, for the memory baseline); a theme
  // change goes through setTheme when the asset has one, and rebuilds it when it has not.
  useEffect(() => {
    const was = live.current;
    if (was && was.props === props && was.handle.setTheme) {
      was.handle.setTheme(sceneTheme);
      return;
    }
    let cancelled = false;
    setReady('false');
    void frames(baseline.current ? 0 : 2).then(() => {
      if (cancelled) return;
      if (!baseline.current) baseline.current = memoryOf(gl);
      if (live.current) retire(live.current.handle);
      const made = record.factory!({ ...props, theme: sceneTheme }, look);
      live.current = { handle: made, props };
      setHandle(made);
    });
    return () => {
      cancelled = true;
    };
  }, [gl, record, props, sceneTheme]);
  useEffect(() => () => void (live.current && retire(live.current.handle)), []);

  // Ready once the asset is in the scene and drawn twice.
  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    void frames(2).then(() => !cancelled && setReady('true'));
    return () => {
      cancelled = true;
    };
  }, [handle]);

  useEffect(() => void gl.setClearColor(look.colour(sceneTheme, 'stage')), [gl, sceneTheme]);

  // The camera preset.
  useEffect(() => {
    const view = record.views.find((each) => each.name === settings.view) ?? record.views[0]!;
    camera.position.set(...view.position);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = view.fov ?? 40;
      camera.updateProjectionMatrix();
    }
    if (controls) {
      controls.target.set(...view.target);
      controls.update();
    } else camera.lookAt(...view.target);
  }, [camera, controls, record, settings.view]);

  useFrame((_, dt) => {
    const now = live.current;
    if (!now || disposed.has(now.handle)) return;
    const { reduced, tier } = settingsNow.current;
    now.handle.update(Math.min(dt, 0.1), { ...preview.state, reduced, tier });
  });

  // The test hook.
  useEffect(() => {
    const hook: AssetPageHook = {
      id: record.id,
      code: record.code,
      version: record.version,
      status: record.status,
      approvedVersion: record.approvedVersion,
      ready: () => document.documentElement.dataset.ready === 'true',
      current: () => ({ ...settingsNow.current }),
      states: () => record.states.map((each) => each.name),
      views: () => record.views.map((each) => each.name),
      scene: () => {
        const group = live.current?.handle.group;
        if (!group) return [];
        const entries: ReturnType<AssetPageHook['scene']> = [];
        const walk = (object: THREE.Object3D, depth: number) => {
          entries.push({ name: object.name, type: object.type, visible: object.visible, depth });
          for (const child of object.children) walk(child, depth + 1);
        };
        walk(group, 0);
        return entries;
      },
      signature: () => (live.current ? motionSignature(live.current.handle.group) : ''),
      memory: () => memoryOf(gl),
      baseline: () => baseline.current ?? memoryOf(gl),
      drawCalls: () => {
        const autoReset = gl.info.autoReset;
        gl.info.autoReset = false;
        gl.info.reset();
        gl.setRenderTarget(null);
        gl.render(scene, camera);
        const calls = gl.info.render.calls;
        gl.info.autoReset = autoReset;
        return calls;
      },
      composer: () => {
        const running = composer.current;
        const effects = running ? running.passes.flatMap((pass) => (pass as { effects?: { name: string }[] }).effects ?? []) : [];
        const bloom = effects.find((effect): effect is LayerBloomEffect => effect instanceof LayerBloomEffect);
        return {
          enabled: Boolean(running),
          effects: effects.map((effect) => effect.name),
          ...(bloom ? { bloom: { layer: bloom.layer, ...bloom.report, members: bloom.members().map((o) => o.name || o.type) } } : {}),
        };
      },
      worldRotations: () => {
        const found: ReturnType<AssetPageHook['worldRotations']> = [];
        live.current?.handle.group.traverse((object) => {
          if (!object.name) return;
          const q = new THREE.Quaternion();
          object.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
          found.push({ name: object.name, quaternion: [q.x, q.y, q.z, q.w] });
        });
        return found;
      },
      teardown: async () => {
        if (live.current) retire(live.current.handle);
        await frames(2);
        return memoryOf(gl);
      },
      // ticket 21
      probe: () => {
        const probe = live.current?.handle.group.userData.probe as (() => unknown) | undefined;
        return typeof probe === 'function' ? probe() : null;
      },
      look: () => (hook.probe() as { look?: unknown } | null)?.look ?? null,
      fingerprint: () => (live.current ? geometryFingerprint(live.current.handle.group) : null),
      materials: () => (live.current ? materialFacts(live.current.handle.group, look.layers.bloom) : null),
    };
    window.assetPage = hook;
  }, [gl, scene, camera, record, composer]);

  if (!handle) return null;
  return (
    <>
      <primitive object={handle.group} dispose={null} />
      {typeof handle.group.userData.reservedRadius === 'number' ? <ReservedRadius group={handle.group} /> : null}
    </>
  );
}

/** L9.1's selective bloom: blooms the bloom layer only (LayerBloomEffect), as the meta prototype does. */
function LayerBloom() {
  const { scene, camera } = useThree();
  const effect = useMemo(() => new LayerBloomEffect(scene, camera, look), [scene, camera]);
  useEffect(() => () => effect.dispose(), [effect]);
  return <primitive object={effect} dispose={null} />;
}

function Hud({ record, settings, go }: { record: AssetRecord; settings: PageSettings; go: (patch: Partial<PageSettings>) => void }) {
  const index = Math.max(0, record.states.findIndex((each) => each.name === settings.state));
  const preview = record.states[index]!;
  // Stepping to a state brings the theme it is judged in, if it names one.
  const step = (by: number) => {
    const next = record.states[(index + by + record.states.length) % record.states.length]!;
    go({ state: next.name, theme: next.theme ?? settings.theme });
  };
  const toggle = (label: string, on: boolean, flip: () => void, onText: string, offText: string) => (
    <button type="button" aria-pressed={on} onClick={flip} title={label}>
      {on ? onText : offText}
    </button>
  );
  return (
    <>
      <header className="hud hud-title">
        <p className="code">{record.code}</p>
        <h1>{record.name}</h1>
        <p className={`status status-${record.status.replace(/ /g, '-')}`} data-testid="status">
          {record.status}
        </p>
        <p className="version">
          version {record.version ?? 'none'} · approved {record.approvedVersion ?? 'none'}
        </p>
      </header>
      <nav className="hud hud-controls" aria-label="Asset prototype controls">
        <div className="row" role="group" aria-label="State">
          <span className="label">State</span>
          <button type="button" onClick={() => step(-1)} aria-label="Previous state">
            ‹
          </button>
          <output aria-live="polite">
            {preview.label ?? preview.name} <small>{index + 1}/{record.states.length}</small>
          </output>
          <button type="button" onClick={() => step(1)} aria-label="Next state">
            ›
          </button>
        </div>
        <div className="row" role="group" aria-label="View">
          <span className="label">View</span>
          {record.views.map((view) => (
            <button type="button" key={view.name} aria-pressed={view.name === settings.view} onClick={() => go({ view: view.name })}>
              {view.name}
            </button>
          ))}
        </div>
        <div className="row" role="group" aria-label="Switches">
          {(['dark', 'light'] as const).map((theme) => (
            <button type="button" key={theme} aria-pressed={settings.theme === theme} onClick={() => go({ theme })}>
              {theme === 'dark' ? 'Dark' : 'Light'}
            </button>
          ))}
          {toggle('Reduced motion', settings.reduced, () => go({ reduced: !settings.reduced }), 'Reduced motion', 'Full motion')}
          {toggle('Effects tier', settings.tier === 'high', () => go({ tier: settings.tier === 'high' ? 'low' : 'high' }), 'High tier', 'Low tier')}
        </div>
      </nav>
    </>
  );
}

export function AssetPage({ record }: { record: AssetRecord }) {
  const [settings, setSettings] = useState(() => readFragment(window.location.hash, record, { prefersReduced: prefersReduced() }));
  useEffect(() => {
    const read = () => setSettings(readFragment(window.location.hash, record, { prefersReduced: prefersReduced() }));
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [record]);
  usePaletteVariables(settings.theme);
  const composer = useRef<Composer | null>(null);
  const go = (patch: Partial<PageSettings>) => {
    window.location.hash = writeFragment({ ...settings, ...patch });
  };
  return (
    <>
      <Canvas
        className="stage"
        frameloop="always"
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        camera={{ fov: 40, near: 0.05, far: 400 }}
      >
        <Stage record={record} settings={settings} composer={composer} />
        <OrbitControls makeDefault enableDamping={!settings.reduced} enablePan={false} />
        {settings.tier === 'high' ? (
          <EffectComposer ref={composer}>
            <LayerBloom />
          </EffectComposer>
        ) : null}
      </Canvas>
      <Hud record={record} settings={settings} go={go} />
    </>
  );
}
