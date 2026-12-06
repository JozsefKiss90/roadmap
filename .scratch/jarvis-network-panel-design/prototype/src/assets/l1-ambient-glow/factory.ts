/**
 * L1.3 ambient-glow, v3 (spec revision 3, D8 and D4; ticket 33): the platform of the direction frame,
 * ported from the S0 drawing `platform`. The registry name stays; the role is the ground the panel
 * stands on.
 *
 * - The face: a flat ring from 0.70 to 5.1 world units at y −0.24, platform.face at α 0.74, unlit
 *   (MeshBasicMaterial), writing no depth, drawn early (render order −10). It is the panel's only
 *   full-view transparent layer (D16); the ground grid shows faintly through it.
 * - The guide rings: the layout's three guide radii (160, 280, 360) as one kit ink at y −0.235,
 *   1 px at α 0.1 in structure.dim.
 *
 * No radial lines (the spokes replace them), no lights, no motion and no states [designed: 33].
 * Two draws (the guide rings' halo pass, at alpha 0, is hidden). Its numbers are in src/look/assets/l1-ambient-glow.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { RADII } from '../../layout/index.ts';
import own from '../../look/assets/l1-ambient-glow.ts';
import type { LookAuthor } from '../../look/index.ts';
import { drawInks, Ink } from '../kit/ink.ts';

/** The meta prototype also passes `specimen` and `wedges` (its composition line); v3 draws neither. */
export type AmbientGlowProps = AssetProps;

const F = own.params.face;
const G = own.params.guide;

export const createAmbientGlow: AssetFactory<AmbientGlowProps> = (props, look) => {
  const geometry = new THREE.RingGeometry(F.inner.value, F.outer.value, F.segments.value, 1).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ name: 'ambient-glow:platform', transparent: true, opacity: F.alpha.value, depthWrite: false, toneMapped: false });
  const face = new THREE.Mesh(geometry, material);
  face.name = 'ambient-glow:platform';
  face.position.y = F.y.value;
  face.renderOrder = F.renderOrder.value;
  face.layers.set(look.layers.base);

  const guide = new Ink(look.colour(props.theme, own.colours.guide));
  for (const r of RADII.guideRings) guide.arc(r, 0, Math.PI * 2, G.y.value, G.widthPx.value, G.alpha.value);
  const [rings] = drawInks('ambient-glow:guide', [guide], { layer: look.layers.base });
  // the guide rings have no halo (alpha 0): its draw is skipped
  rings!.halo.visible = rings!.peak.haloAlpha > 0;

  const group = new THREE.Group();
  group.name = 'l1-ambient-glow';
  group.add(face, rings!.core, rings!.halo);

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    material.color.copy(look.colour(next, own.colours.face));
    rings!.setColour(look.colour(next, own.colours.guide), 1);
  };
  setTheme(props.theme);

  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    // the brightest mark: a guide ring over the face
    peak: { role: 'guide ring', colour: own.colours.guide, emission: 1, alpha: G.alpha.value },
    states: { face: { role: 'platform face', colour: own.colours.face, emission: 1, alpha: F.alpha.value } },
    facts: {
      inner: F.inner.value,
      outer: F.outer.value,
      faceY: F.y.value,
      faceAlpha: F.alpha.value,
      guideRadii: RADII.guideRings.join(','),
      guideAlpha: G.alpha.value,
      radialLines: false,
      lights: 0,
      fullViewTransparent: true,
    },
  }));

  return {
    group,
    update() {},
    setTheme,
    dispose() {
      group.clear();
      geometry.dispose();
      material.dispose();
      rings!.dispose();
    },
  };
};
