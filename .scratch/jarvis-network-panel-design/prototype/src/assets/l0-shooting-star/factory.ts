/**
 * L0.4 shooting-star, v3 (spec revision 3, D8; ticket 33): the signal packet, designed in the
 * direction frame's language [designed: 33] (the frame, a still, cannot show an event 20 to 40 s
 * apart). The registry name stays.
 *
 * - Form: one lime voxel (the kit's shaded cube, voxel.lit), translucent, resting on the L0.1 ground
 *   plane (grid.ts: y = −9, cell 1.6).
 * - Motion: every 20 to 40 s at random (seeded), it glides along one grid line, z = −1.6 k for k 13
 *   to 16 (the ground the rest camera sees clear of the platform, behind the disc), across ten
 *   cells in x, fading in and out at the ends. Like L0.1 it is a background entry, so it shares the
 *   grid's world frame.
 * - Forced (`forced: true`, the asset page's state): glides run back to back, the first already
 *   under way, so a capture always shows one. The meta prototype never forces it.
 * - High tier only; none under reduced motion. Never on the bloom layer.
 *
 * One draw while a glide shows. Its numbers are in src/look/assets/l0-shooting-star.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import own from '../../look/assets/l0-shooting-star.ts';
import type { LookAuthor } from '../../look/index.ts';
import { rng } from '../../look/rng.ts';
import { voxels } from '../kit/voxel.ts';
import { GRID_CELL, GROUND_Y } from '../l0-void-backdrop/grid.ts';

export interface ShootingStarProps extends AssetProps {
  /** Run glides back to back, starting mid-glide (for the asset page and its captures). */
  forced?: boolean;
}

const P = own.params;
/** Seconds between the starts of two glides, at random in this range (D8: 20 to 40 s). */
export const GAP_S = [P.gapFromS.value, P.gapToS.value] as const;
const GLIDE_S = P.glideS.value;
const SIZE = P.size.value;

interface Glide {
  z: number;
  x0: number;
  /** +1 or −1: the way along the line. */
  way: number;
}

export const createShootingStar: AssetFactory<ShootingStarProps> = (props, look) => {
  const random = rng(`signal-packet:${props.seed ?? 4048}`);
  const forced = props.forced === true;

  // one voxel at the mesh's origin: the glide moves the mesh itself
  const set = voxels('shooting-star:packet', [{ at: [0, 0, 0], size: SIZE, colour: look.colour(props.theme, own.colours.voxel) }], P.alpha.value);
  const mesh = set.mesh;
  const material = mesh.material as THREE.MeshBasicMaterial;
  mesh.layers.set(look.layers.base);
  mesh.visible = false;
  const group = new THREE.Group();
  group.name = 'l0-shooting-star';
  group.add(mesh);
  group.userData.flight = 0;

  const span = P.cells.value * GRID_CELL;
  const newGlide = (): Glide => {
    const k = P.lineFrom.value + Math.floor(random() * (P.lineTo.value - P.lineFrom.value + 1));
    const way = random() < 0.5 ? -1 : 1;
    return { z: -GRID_CELL * k, x0: (-way * span) / 2, way };
  };
  const gap = () => GAP_S[0] + random() * (GAP_S[1] - GAP_S[0]);

  let glide: Glide | null = null;
  /** Seconds into the current glide, or (between glides) seconds until the next. */
  let clock = forced ? GLIDE_S * 0.5 : 0;
  let wait = forced ? 0 : gap();
  if (forced) {
    glide = newGlide();
    group.userData.flight = 1;
  }
  const place = () => {
    if (!glide) return;
    const t = Math.min(1, clock / GLIDE_S), f = P.fadeShare.value;
    mesh.position.set(glide.x0 + glide.way * span * t, GROUND_Y + SIZE / 2, glide.z);
    material.opacity = P.alpha.value * Math.min(1, t / f, (1 - t) / f);
  };

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    mesh.setColorAt(0, look.colour(next, own.colours.voxel));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  setTheme(props.theme);

  // A test seam for scripts/check-21/33-environment.mjs: start a glide now, half way through, so a
  // check can see whether the tier and reduced motion let it show. A function, never serialized.
  group.userData.probe = () => ({
    gliding: glide !== null,
    start() { glide = newGlide(); clock = GLIDE_S * 0.5; group.userData.flight += 1; place(); },
  });
  look.report.attach(group, (): LookAuthor => ({
    family: 'M06',
    theme,
    colours: own.colours,
    peak: { role: 'the packet, mid glide', colour: own.colours.voxel, emission: 1, alpha: P.alpha.value },
    facts: { gliding: mesh.visible, glideS: GLIDE_S, gapFromS: GAP_S[0], gapToS: GAP_S[1], size: SIZE, groundY: GROUND_Y, cell: GRID_CELL, highTierOnly: true },
  }));

  return {
    group,
    update(dt: number, state: AssetState) {
      if (state.reduced || state.tier === 'low') {
        mesh.visible = false;
        return;
      }
      if (glide) {
        clock += dt;
        if (clock >= GLIDE_S) {
          // the glide is over: the next one waits its gap (from this glide's start), or, forced, starts now
          const over = clock - GLIDE_S;
          glide = null;
          clock = 0;
          wait = forced ? -over : Math.max(0, gap() - GLIDE_S) - over;
        }
      } else wait -= dt;
      if (!glide && wait <= 0) {
        glide = newGlide();
        clock = -wait;
        group.userData.flight += 1;
      }
      mesh.visible = glide !== null;
      place();
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      set.dispose();
    },
  };
};
