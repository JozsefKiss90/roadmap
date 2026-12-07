/**
 * The scene blend (L9.7 light-scene, the owner's request of 2026-12-07). On the void an additive sprite
 * adds its colour, so where sprites crowd the colour climbs toward white. Paper cannot be lit further: in
 * the light scene the same sprite multiplies the paper toward its colour instead, so where sprites crowd
 * the colour deepens. Per fragment with colour c and alpha a over d:
 *
 *   dark   d + a·c                (AdditiveBlending)
 *   light  d · (1 − a + a·c)      (DstColor × premultiplied source, plus d × (1 − a))
 *
 * In the light scene a colour above 1 (an emission) is scaled back into range by its largest channel, so
 * it keeps its hue and never lightens the paper, and the alpha takes the scale instead: what shone brighter
 * on the void stains the paper more densely. The materials' own shaders are patched once to
 * premultiply under the SCENE_MULTIPLY define; MeshBasicMaterial and PointsMaterial premultiply through
 * three's own premultipliedAlpha.
 */
import * as THREE from 'three';
import type { Theme } from '../contract.ts';

const MARK = '/* scene-multiply */';
const TAIL = `${MARK}
#ifdef SCENE_MULTIPLY
  float scenePeak = max(1.0, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));
  gl_FragColor.rgb /= scenePeak;
  gl_FragColor.a = min(1.0, gl_FragColor.a * scenePeak * SCENE_DENSITY);
  gl_FragColor.rgb *= gl_FragColor.a;
#endif
}`;

function patch(material: THREE.ShaderMaterial): void {
  if (material.fragmentShader.includes(MARK)) return;
  const end = material.fragmentShader.lastIndexOf('}');
  if (end < 0) throw new Error(`"${material.name}": a fragment shader with no closing brace cannot take the scene blend.`);
  material.fragmentShader = material.fragmentShader.slice(0, end) + TAIL + material.fragmentShader.slice(end + 1);
}

/**
 * Sets a once-additive material's blend for the scene theme: additive on the void, multiply on paper.
 * `density` scales the alpha on paper (a ShaderMaterial's fragment alpha, another material's opacity),
 * where a sparse sprite that shone on the void would barely stain the paper.
 */
export function sceneBlend(material: THREE.Material, theme: Theme, density = 1): void {
  const light = theme === 'light';
  if (material instanceof THREE.ShaderMaterial) {
    patch(material);
    material.defines = { ...material.defines };
    if (light) Object.assign(material.defines, { SCENE_MULTIPLY: '', SCENE_DENSITY: density.toFixed(4) });
    else { delete material.defines.SCENE_MULTIPLY; delete material.defines.SCENE_DENSITY; }
  } else {
    material.premultipliedAlpha = light;
    const base = (material.userData.darkOpacity ??= material.opacity) as number;
    material.opacity = light ? Math.min(1, base * density) : base;
  }
  if (light) {
    material.blending = THREE.CustomBlending;
    material.blendEquation = THREE.AddEquation;
    material.blendSrc = THREE.DstColorFactor;
    material.blendDst = THREE.OneMinusSrcAlphaFactor;
    material.blendEquationAlpha = THREE.AddEquation;
    material.blendSrcAlpha = THREE.ZeroFactor;
    material.blendDstAlpha = THREE.OneFactor;
  } else material.blending = THREE.AdditiveBlending;
  material.needsUpdate = true;
}

/** True when the material draws with the light scene's multiply blend. */
export const isSceneMultiply = (material: THREE.Material): boolean =>
  material.blending === THREE.CustomBlending && material.blendSrc === THREE.DstColorFactor && material.blendDst === THREE.OneMinusSrcAlphaFactor;
