/**
 * L0.1 void-backdrop, v3 (spec revision 3, D8; ticket 33): the black void over the far ground grid of
 * the direction frame, ported from the S0 drawing `voidGround`.
 *
 * One inverted sphere (radius 90, BackSide, no depth test or write, render order −1000): one draw
 * call, one fragment shader. Each fragment paints space.void and adds the ground grid where its view
 * ray meets the plane y = −9 (grid.ts: the lattice, antialiased with fwidth, faded by distance, by
 * density and at the horizon), coloured from space.gridFar to space.gridNear with nearness.
 *
 * Never on the bloom layer (D5). No motion but the reveal (L9.3), which fades the grid in
 * [designed: 33]; both tiers draw the same. Its numbers are in src/look/assets/l0-void-backdrop.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { voidFade, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import own from '../../look/assets/l0-void-backdrop.ts';
import type { LookAuthor } from '../../look/index.ts';
import { GRID_GLSL, GRID_UNIFORMS } from './grid.ts';

export interface VoidBackdropProps extends AssetProps {
  /** The sphere's radius in world units; it must sit inside the camera's far plane. */
  radius?: number;
}

const S = own.params.sphere;
const G = own.params.grid;

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  ${GRID_GLSL}
  uniform vec3 uVoid, uFar, uNear;
  uniform float uAlpha;
  varying vec3 vWorld;
  void main() {
    vec3 d = normalize(vWorld - cameraPosition);
    vec2 g = grid(d);
    float t = (-uDepth - cameraPosition.y) / min(d.y, -1e-4);
    float nearness = 1.0 - smoothstep(uNearT, uFarT, t);
    vec3 c = uVoid + mix(uFar, uNear, nearness) * g.x * g.y * uAlpha;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

export const createVoidBackdrop: AssetFactory<VoidBackdropProps> = (props, look) => {
  const radius = props.radius ?? S.radius.value;
  const geometry = new THREE.SphereGeometry(radius, S.widthSegments.value, S.heightSegments.value);
  const uniforms: Record<string, THREE.IUniform> = {
    uVoid: { value: new THREE.Color() },
    uFar: { value: new THREE.Color() },
    uNear: { value: new THREE.Color() },
    uAlpha: { value: G.alpha.value },
    ...Object.fromEntries(Object.entries(GRID_UNIFORMS).map(([k, v]) => [k, { value: v }])),
  };
  const material = new THREE.ShaderMaterial({
    name: 'void-backdrop',
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'void-backdrop:sphere';
  mesh.frustumCulled = false;
  mesh.renderOrder = S.renderOrder.value;
  mesh.layers.set(look.layers.base);
  const group = new THREE.Group();
  group.name = 'l0-void-backdrop';
  group.add(mesh);

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    (uniforms.uVoid!.value as THREE.Color).copy(look.colour(next, own.colours.void));
    (uniforms.uFar!.value as THREE.Color).copy(look.colour(next, own.colours.far));
    (uniforms.uNear!.value as THREE.Color).copy(look.colour(next, own.colours.near));
  };
  setTheme(props.theme);

  look.report.attach(group, (): LookAuthor => ({
    family: 'M01',
    alsoFamily: 'M02',
    theme,
    colours: own.colours,
    // the brightest thing it draws: a near grid line, whole
    peak: { role: 'near grid line', colour: own.colours.near, emission: 1, alpha: uniforms.uAlpha!.value as number },
    states: {
      void: { role: 'void', colour: own.colours.void, emission: 1, alpha: 1 },
      farLine: { role: 'far grid line', colour: own.colours.far, emission: 1, alpha: uniforms.uAlpha!.value as number },
    },
    facts: {
      additionalDrawCalls: 0,
      groundY: -G.depth.value,
      cell: G.cell.value,
      nearT: G.nearT.value,
      farT: G.farT.value,
      denseFrom: G.denseFrom.value,
      denseTo: G.denseTo.value,
      reveal: uniforms.uAlpha!.value as number,
    },
    passes: { 'void-backdrop:sphere': { opacity: 1 } },
  }));

  return {
    group,
    update(_dt: number, state: AssetState) {
      uniforms.uAlpha!.value = G.alpha.value * voidFade(state as RevealState);
    },
    setTheme,
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
};
