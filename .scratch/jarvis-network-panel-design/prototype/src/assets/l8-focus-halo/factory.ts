/**
 * L8.2 focus-halo, v2 (spec revision 3, D11; ticket 38): a pixel-stepped ring lying on the plane round
 * the focused star, need, note or cluster cartouche. Its numbers are in src/look/assets/l8-focus-halo.ts.
 *
 * - The form `[designed: 38]`: the kit's pixel circle (src/assets/kit/pixel.ts: the stepped outline
 *   of a disc on a square grid) at radius 1 with four short ticks across it at k·90°, drawn by the
 *   kit's ink as ONE vector line of `look.lines` (two calls: cores and halo) in `tile.hot`, over the
 *   scene (no depth test), as v1.
 * - Today's triggers and timing [G]: it follows the target, each frame at the focus's world place, so
 *   it stays on the focus while the camera flies; it is scaled to the kind's radius; it turns slowly
 *   about the focus (0.18 rad/s), not under reduced motion. A tier focus has none (a tier is marked
 *   by its plate and label).
 *
 * Pure three.js, no DOM. `group.userData.probe()` reports what it draws (`metaPanel.probe('L8.2')`).
 */
import * as THREE from 'three';
import type { AssetFactory, Theme } from '../../contract.ts';
import type { Vec3 } from '../../layout/index.ts';
import type { LookAuthor, PeakSpec } from '../../look/index.ts';
import { valueOf } from '../../look/index.ts';
import own from '../../look/assets/l8-focus-halo.ts';
import { drawInks, Ink } from '../kit/ink.ts';
import { pixelCircle } from '../kit/pixel.ts';
import type { HoverReticleProps, TargetKind } from '../l8-hover-reticle/factory.ts';

export type FocusHaloProps = HoverReticleProps;

const P = own.params;
/** The halo's radius in world units, by the focused element's kind. Tiers get none. */
export const RADIUS: Record<Exclude<TargetKind, 'tier'>, number> = {
  tool: valueOf(P.radius.tool), need: valueOf(P.radius.need), note: valueOf(P.radius.note), cluster: valueOf(P.radius.cluster),
};
/** The slow turn, in radians a second (about 35 seconds a turn). */
export const TURN = valueOf(P.turn);

export const createFocusHalo: AssetFactory<FocusHaloProps> = (props, look) => {
  // the ring at radius 1 in its own frame: the mesh is scaled to the kind's radius
  const ink = new Ink(look.colour(props.theme, own.colours.ring));
  const w = valueOf(P.widthPx), a = valueOf(P.alpha), h = valueOf(P.haloAlpha);
  pixelCircle(ink, valueOf(P.ring), valueOf(P.cell), 0, w, a);
  for (let k = 0; k < ink.count; k += 1) ink.styles[k]!.haloAlpha = h;
  const ticks = valueOf(P.ticks);
  for (let k = 0; k < ticks; k += 1) {
    const ang = ((Math.PI * 2) / ticks) * k, cx = Math.cos(ang), cz = Math.sin(ang);
    ink.seg([cx * valueOf(P.tickFrom), 0, cz * valueOf(P.tickFrom)], [cx * valueOf(P.tickTo), 0, cz * valueOf(P.tickTo)], w, a, h, true);
  }
  const [line] = drawInks('focus-halo', [ink], {
    haloScale: valueOf(P.haloScale), filterPx: valueOf(P.filterPx), encodedAlphaPower: valueOf(P.encodedAlphaPower), layer: look.layers.base,
  });
  const ring = new THREE.Group();
  ring.name = 'focus-halo:ring';
  // the line itself is hidden (not only its group), so a hook reading each drawable sees it hidden
  const show = (on: boolean) => { line!.core.visible = on; line!.halo.visible = on && h > 0; };
  for (const o of [line!.core, line!.halo]) {
    (o.material as THREE.Material).depthTest = false;
    o.renderOrder = valueOf(P.renderOrder);
    o.frustumCulled = false;
  }
  ring.add(line!.core, line!.halo);
  show(false);
  const group = new THREE.Group();
  group.name = 'l8-focus-halo';
  group.add(ring);

  let id: string | null = null, kind: string | null = null, angle = 0;
  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    line!.setColour(look.colour(next, own.colours.ring), 1);
  };
  setTheme(props.theme);

  group.userData.probe = () => ({
    id, kind, visible: line!.core.visible, angle,
    at: [ring.position.x, ring.position.y, ring.position.z] as Vec3,
    radius: ring.scale.x,
    segments: ink.count,
    widthPx: w,
  });

  const peak: PeakSpec = { role: 'pixel ring', colour: own.colours.ring, emission: 1, alpha: a };
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    linePath: 'fat',
    peak,
    states: { focusHalo: peak },
    facts: { kit: 'pixel circle, look.lines', segments: ink.count, widthPx: w, haloAlpha: h, turn: TURN },
  }));

  return {
    group,
    update(dt, state) {
      // the turn is a clock of its own: it keeps time while hidden, so a new focus picks it up mid-turn
      if (!state.reduced) {
        angle = (angle + dt * TURN) % (Math.PI * 2);
        ring.rotation.y = angle;
      }
      const next = state.focus ?? null;
      const found = next ? props.locate(next, state.nodes) : null;
      const radius = found ? RADIUS[found.kind as keyof typeof RADIUS] : undefined;
      if (!found || radius === undefined) {
        id = null; kind = null;
        show(false);
        return;
      }
      id = next; kind = found.kind;
      ring.position.set(...found.at);
      ring.scale.setScalar(radius);
      show(true);
    },
    setTheme,
    dispose() {
      group.clear();
      line!.dispose();
    },
  };
};
