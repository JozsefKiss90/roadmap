/**
 * The mock-up's frame hook, run before every render of the panel (overrides/meta/effects.ts):
 *
 * - advances the shared pulse (pulse.ts);
 * - applies, once per object, the moves of moves.ts MATERIAL_MOVES that are material settings rather
 *   than look numbers: additive blending (multiply on the light scene's paper, scene-paint.ts), and the pulse, hot core or travelling band added to a
 *   built-in material's fragment (chained after any onBeforeCompile the factory already set);
 * - exposes the scene, read-only, to the capture script (window.__holo).
 */
import * as THREE from 'three';
import { MATERIAL_MOVES, NO_BAND, type MaterialMove } from './moves.ts';
import { PULSE, tickPulse } from './pulse.ts';
import { paintInScene } from './scene-paint.ts';

interface Options { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera }

const done = new WeakSet<THREE.Material>();

function addToShader(material: THREE.Material, move: MaterialMove) {
  const prior = material.onBeforeCompile;
  const priorKey = material.customProgramCacheKey.bind(material);
  const band = move.band ?? NO_BAND;
  const uniforms = {
    uBeat: PULSE.uBeat, uTime: PULSE.uTime, uMotion: PULSE.uMotion,
    uHoloShimmer: { value: move.shimmer ?? 0 }, uHoloHot: { value: move.hot ?? 0 },
    uHoloBand: { value: new THREE.Vector4(band.emission, band.speed, band.period, band.width) },
  };
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vHoloWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 holoW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          holoW = instanceMatrix * holoW;
        #endif
        vHoloWorld = (modelMatrix * holoW).xyz;
      }`);
    shader.fragmentShader = `varying vec3 vHoloWorld;
      uniform float uBeat, uTime, uMotion, uHoloShimmer, uHoloHot;
      uniform vec4 uHoloBand;\n` + shader.fragmentShader.replace('#include <dithering_fragment>', `
      {
        gl_FragColor.a = min(1.0, gl_FragColor.a * (1.0 + uHoloShimmer * uBeat));
        float top = max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(max(top, 1.0)), uHoloHot * smoothstep(0.35, 1.0, top));
        if (uHoloBand.x > 0.0 && uMotion > 0.0) {
          float ph = fract(atan(vHoloWorld.z, vHoloWorld.x) / uHoloBand.z - uTime * uHoloBand.y);
          float b = smoothstep(0.0, uHoloBand.w * 0.5, ph) * (1.0 - smoothstep(uHoloBand.w * 0.5, uHoloBand.w, ph));
          gl_FragColor.rgb *= 1.0 + uHoloBand.x * b;
        }
      }
      #include <dithering_fragment>`);
  };
  material.customProgramCacheKey = () => `${priorKey()}:holo:${move.code}:${move.shimmer ?? 0}:${move.hot ?? 0}:${band.emission}`;
}

function apply(object: THREE.Object3D) {
  const move = MATERIAL_MOVES[object.name];
  const material = (object as THREE.Mesh).material as THREE.Material | undefined;
  if (!move || !material || Array.isArray(material) || done.has(material)) return;
  done.add(material);
  // additive on the void, multiply on paper (L9.7): the scene blend, in the scene's theme
  if (move.additive) { material.depthWrite = false; material.transparent = true; paintInScene(material); }
  if (move.shimmer || move.hot || move.band) addToShader(material, move);
  material.needsUpdate = true;
}

export function framePatch(options: Options): () => void {
  (window as unknown as { __holo: Options }).__holo = options;
  return () => {
    tickPulse(performance.now());
    options.scene.traverse(apply);
  };
}
