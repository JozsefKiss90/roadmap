/**
 * What the substrate assets' screen-space lines share (the L1.3 floor contours, the L2.2 key contour,
 * the L2.3 bezel hairlines): the look's GLSL line chunks measure in framebuffer pixels, and a factory
 * touches no DOM, so the pixel ratio is read from the renderer that draws the mesh, just before it
 * draws. Until a renderer has drawn it (a Node test), the ratio is 1.
 */
import type { Object3D, WebGLRenderer } from 'three';

/** Keeps `uniform.value` at the pixel ratio of the renderer drawing `mesh`. */
export function followPixelRatio(mesh: Object3D, uniform: { value: number }): void {
  mesh.onBeforeRender = (renderer: WebGLRenderer) => {
    const ratio = renderer.getPixelRatio();
    if (uniform.value !== ratio) uniform.value = ratio;
  };
}
