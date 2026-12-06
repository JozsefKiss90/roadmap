/**
 * L3.2 orbit-halos, v3 (spec revision 3, D8; ticket 33): the particle halo of the direction frame,
 * ported from the S0 drawing `orbitHalo`. One band of floating particles beyond the disc replaces
 * both v1 dotted orbits: about 1,400 seeded points between halos[0] + 4 and halos[1] + 6, spread
 * about the band's middle (the kit's ringParticles), in three fixed screen-size classes. One draw:
 * one Points object whose points carry their class's size and alpha (the kit's pointSet draws one
 * class a call; one call keeps the panel inside its budget, D16). The points are square, as the
 * kit's. No line, no dashes, no satellites (owner ruling).
 *
 * [designed: 33] The halo turns about the centre at v1's creep rate, one turn in 600 s; under
 * reduced motion it holds still. Both tiers draw the same. Its numbers are in
 * src/look/assets/l3-orbit-halos.ts; its colour is the D6 role orbit.speck.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { RADII } from '../../layout/index.ts';
import own from '../../look/assets/l3-orbit-halos.ts';
import type { LookAuthor } from '../../look/index.ts';
import { ringParticles, type SizeClass } from '../kit/particles.ts';

const P = own.params;
const CLASSES: readonly SizeClass[] = ['small', 'mid', 'big'];

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_PointSize = aSize * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(uColor, vAlpha);
    #include <colorspace_fragment>
  }
`;

export const createOrbitHalos: AssetFactory<AssetProps> = (props, look) => {
  const sets = ringParticles({
    seed: own.fixed.seed,
    count: P.count.value,
    inner: RADII.halos[0] + P.innerPad.value,
    outer: RADII.halos[1] + P.outerPad.value,
    y: P.y.value,
    jitterY: P.jitterY.value,
    thresholds: { mid: P.thresholds.mid.value, big: P.thresholds.big.value },
  });
  const positions: number[] = [], size: number[] = [], alpha: number[] = [];
  for (const each of CLASSES) {
    const at = sets[each];
    positions.push(...at);
    for (let i = 0; i < at.length / 3; i += 1) {
      size.push(P.classes[each].sizePx.value);
      alpha.push(P.classes[each].alpha.value);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1));
  const uniforms = { uColor: { value: new THREE.Color() }, uPixelRatio: { value: 1 } };
  const material = new THREE.ShaderMaterial({ name: 'orbit-halos', uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false });
  const points = new THREE.Points(geometry, material);
  points.name = 'orbit-halos:specks';
  points.userData.kit = 'particles';
  points.layers.set(look.layers.base);
  points.onBeforeRender = (renderer) => { uniforms.uPixelRatio.value = renderer.getPixelRatio(); };
  const group = new THREE.Group();
  group.name = 'l3-orbit-halos';
  group.add(points);

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    uniforms.uColor.value.copy(look.colour(next, own.colours.speck));
  };
  setTheme(props.theme);

  const peakOf = (size: SizeClass) => ({ role: `${size} speck`, colour: own.colours.speck, emission: 1, alpha: P.classes[size].alpha.value });
  look.report.attach(group, (): LookAuthor => ({
    family: own.family,
    theme,
    colours: own.colours,
    peak: peakOf('big'),
    states: { small: peakOf('small'), mid: peakOf('mid'), big: peakOf('big') },
    facts: {
      particles: CLASSES.reduce((n, size) => n + sets[size].length / 3, 0),
      small: sets.small.length / 3,
      mid: sets.mid.length / 3,
      big: sets.big.length / 3,
      inner: RADII.halos[0] + P.innerPad.value,
      outer: RADII.halos[1] + P.outerPad.value,
      seed: own.fixed.seed,
      line: false,
      turn: group.rotation.y,
    },
  }));

  const rate = (Math.PI * 2) / P.turnPeriodS.value;
  return {
    group,
    update(dt: number, state: AssetState) {
      if (state.reduced) return; // the halo holds where it stands
      group.rotation.y = (group.rotation.y - dt * rate) % (Math.PI * 2);
    },
    setTheme,
    dispose() {
      group.clear();
      geometry.dispose();
      material.dispose();
    },
  };
};
