/**
 * The 3D pattern of the AI disruption infographics, set by page 3 (the AI stack) and reused by the iceberg
 * (ticket 07) and the scale (ticket 10). spec.md, "Motion and 3D".
 *
 * A 3D page has two drawings that say the same thing:
 *
 * - The still: a diagram-design drawing generated into diagrams/<nn>-<page>.html by a module in
 *   scripts/drawings/, registered in scripts/draw.ts. Its <svg> is the page's `drawing`, and it carries every
 *   label, value and claim id of the page.
 * - The scene: a React Three Fiber component (the page's `three`), bundled into the single file with three.js.
 *   It draws only geometry. Its words are the still's own <svg>, laid over the canvas with the still's shapes
 *   hidden, and moved with the geometry; so the moving version carries exactly the still's claim ids and never
 *   hides a value the still shows.
 *
 * The still is shown instead of the scene (decided here, once, for every 3D page):
 * 1. under prefers-reduced-motion: reduce;
 * 2. when 3D cannot start: no WebGL context, the renderer fails to start, a scene throws, or the context is lost
 *    (the scene calls `fail`);
 * 3. in the exported image: npm run export takes every page under reduced motion, so rule 1 covers it.
 *
 * The probe: the scene calls `moving()` when its motion starts (the owner's action) and `settled()` when it has
 * come to rest; the check and the export wait for settled. The still is settled at once.
 *
 * To add another 3D page:
 * 1. Write its still: scripts/drawings/<nn>-<page>.ts, called from scripts/draw.ts. Describe the drawing's parts,
 *    words and claim ids in one module under src/pages/<page>/ that both the still and the scene import.
 * 2. Write its scene: src/pages/<page>/<Name>3D.tsx, a component taking SceneProps. Render a <Canvas> with
 *    `flat` (no tone mapping, so token colours land as given), `frameloop="demand"` (no work while nothing
 *    moves; call invalidate() while animating) and `resize={{ offsetSize: true }}` (the page panel is scaled
 *    with a CSS transform, and the canvas must take its unscaled size). Take colours from tokenColour() in
 *    ./colours.ts, never a value. Lay the `still` <svg> over the canvas (class "three-overlay" hides its shapes;
 *    see three.css) and move its leaders in useFrame.
 * 3. Give the page's PageSpec `three: <Name>3D`. Page.tsx renders Drawing3D for it.
 * 4. Run npm run check: measurement 6 compares the scene's claim ids with the still's, measurement 4 fails on a
 *    console error or an outside request.
 */
import { Component, useCallback, useLayoutEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { PageSpec } from '../plan.ts';
import { report } from '../probe.ts';
import './three.css';

/** What Drawing3D hands a scene. */
export type SceneProps = {
  /** The still's <svg>, to lay over the canvas as the scene's labels. */
  still: string;
  /** The scene's motion has started: the probe reports it unsettled. */
  moving: () => void;
  /** The scene's motion has come to rest. */
  settled: () => void;
  /** 3D cannot go on (the context was lost): show the still. */
  fail: () => void;
};

export type Scene3D = ComponentType<SceneProps>;

/** Whether this browser can make a WebGL context at all. The test context is released at once. */
function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shows the still when the scene throws, while rendering or while its renderer starts. */
class FallBack extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The central drawing of a 3D page: its scene, or its still under the rules above. */
export function Drawing3D({ page, scene: Scene }: { page: PageSpec; scene: Scene3D }) {
  const [still, setStill] = useState(() => reducedMotion() || !webglAvailable());
  const fail = useCallback(() => setStill(true), []);
  const moving = useCallback(() => report.moving(page.id), [page.id]);
  const settled = useCallback(() => report.settled(page.id), [page.id]);
  useLayoutEffect(() => {
    report.motion(still ? 'still' : 'moving');
    if (still) report.settled(page.id);
  }, [still, page.id]);
  if (still) return <figure className="drawing" dangerouslySetInnerHTML={{ __html: page.drawing }} />;
  return (
    <figure className="drawing drawing-3d">
      <FallBack onError={fail}>
        <Scene still={page.drawing} moving={moving} settled={settled} fail={fail} />
      </FallBack>
    </figure>
  );
}
