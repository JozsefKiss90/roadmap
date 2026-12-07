/**
 * L9.1 selective-bloom: bloom on the look's bloom layer only (look.layers.bloom, layer 11).
 *
 * postprocessing's SelectiveBloomEffect masks the main image by depth, which drops every object that
 * writes no depth: the additive sprites, halos and glows that most of the neon is made of. This
 * effect renders the bloom source itself instead: the scene again, with the camera seeing only the
 * bloom layer, into its own buffer (half size: the bloom blurs it anyway), over transparent black.
 * Only that buffer feeds the luminance threshold and the blur, so an object that is not on the bloom
 * layer can never bloom, whatever its brightness: structure and labels stay crisp. Objects on the
 * bloom layer stay on their base layer too, so they are still drawn once, crisp, in the main image.
 *
 * An object on the bloom layer that blooms only in part (a glyph that blooms only once it ignites)
 * sets `userData.bloomSource(on)`: it is called with true just before the source pass and with false
 * just after, so the object can draw only its glowing part into the source.
 *
 * Used by the meta prototype's composer (src/meta/effects.ts) and the asset preview page
 * (src/asset-pages/AssetPage.tsx). No React, no DOM.
 */
import { BlendFunction, BloomEffect } from 'postprocessing';
import bloomLook from '../../look/assets/l9-selective-bloom.ts';
import { valueOf } from '../../look/param.ts';
import * as THREE from 'three';
import type { SharedLook, Theme } from '../../contract.ts';
import { isSceneMultiply } from '../../look/blend.ts';

/** What the last bloom source pass drew: measured, for the test hooks. */
export interface BloomSourceReport {
  /** The camera's layer mask while the source was drawn: only the bloom layer's bit. */
  mask: number;
  /** Draw calls in the source pass. */
  calls: number;
  /** Source passes drawn so far. */
  passes: number;
}

/**
 * L9.7 light-scene: paper cannot be lit further, so on it the bloom tints instead of adding light. The
 * blurred glow keeps its hue (scaled by its largest channel) and multiplies the image toward it, by a
 * share that grows with the glow's strength and stops at LIGHT_MAX: a glow reads as its colour bleeding
 * into the paper around the lit part. The light palette's lit colours are deeper, so the threshold drops
 * to LIGHT_THRESHOLD; a sprite that multiplies the paper would leave nothing on the source's black, so
 * in the source pass it is drawn additively, as on the void.
 */
const LIGHT_STRENGTH = 0.32, LIGHT_MAX = 0.5, LIGHT_THRESHOLD = 0.12;
const LIGHT_SHADER = `#ifdef FRAMEBUFFER_PRECISION_HIGH
uniform mediump sampler2D map;
#else
uniform lowp sampler2D map;
#endif
uniform float intensity;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 glow = texture2D(map, uv).rgb * intensity;
  float peak = max(glow.r, max(glow.g, glow.b));
  vec3 hue = glow / max(peak, 1e-4);
  float share = clamp(peak * ${LIGHT_STRENGTH.toFixed(3)}, 0.0, ${LIGHT_MAX.toFixed(3)});
  outputColor = vec4(mix(vec3(1.0), hue, share), 1.0);
}`;

export class LayerBloomEffect extends BloomEffect {
  readonly layer: number;
  readonly source: THREE.WebGLRenderTarget;
  readonly report: BloomSourceReport = { mask: 0, calls: 0, passes: 0 };
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private readonly clear = new THREE.Color();
  private readonly scale: number;
  private darkShader: string | null = null;
  private darkThreshold = 0;
  /** The scene theme the bloom is drawn for (L9.7). */
  theme: Theme = 'dark';

  /** The bloom's numbers are the redesign's (spec D13), from src/look/assets/l9-selective-bloom.ts. look.bloom keeps v1's. */
  constructor(scene: THREE.Scene, camera: THREE.Camera, look: SharedLook, { scale = valueOf(bloomLook.params.sourceScale) }: { scale?: number } = {}) {
    super({
      luminanceThreshold: valueOf(bloomLook.params.threshold),
      luminanceSmoothing: valueOf(bloomLook.params.smoothing),
      intensity: valueOf(bloomLook.params.intensity),
      mipmapBlur: true,
      radius: valueOf(bloomLook.params.blurRadius),
      levels: bloomLook.params.blurLevels.value,
    });
    this.name = 'LayerBloomEffect';
    this.scene = scene;
    this.camera = camera;
    this.layer = look.layers.bloom;
    this.scale = scale;
    this.source = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, type: THREE.HalfFloatType });
    this.source.texture.name = 'Bloom.Layer';
  }

  /** L9.7: screen the glow onto the void, or multiply the paper toward it. */
  setSceneTheme(theme: Theme): void {
    if (theme === this.theme) return;
    this.darkShader ??= this.getFragmentShader();
    if (this.theme === 'dark') this.darkThreshold = this.luminanceMaterial.threshold;
    this.luminanceMaterial.threshold = theme === 'light' ? LIGHT_THRESHOLD : this.darkThreshold;
    this.theme = theme;
    this.setFragmentShader(theme === 'light' ? LIGHT_SHADER : this.darkShader);
    this.blendMode.blendFunction = theme === 'light' ? BlendFunction.MULTIPLY : BlendFunction.SCREEN;
  }

  /** The bloom's settings as drawn now (numbers only), for the test hook. */
  settings(): Record<string, number> {
    const blur = (this as unknown as { mipmapBlurPass: { radius: number; levels: number } }).mipmapBlurPass;
    return { intensity: this.intensity, threshold: this.luminanceMaterial.threshold, smoothing: this.luminanceMaterial.smoothing, blurRadius: blur.radius, blurLevels: blur.levels, sourceScale: this.scale };
  }

  /** Every visible object the bloom source draws: on the bloom layer, it and its ancestors visible. */
  members(): THREE.Object3D[] {
    const found: THREE.Object3D[] = [];
    const probe = new THREE.Layers();
    probe.set(this.layer);
    this.scene.traverseVisible((o) => { if ((o as THREE.Mesh).geometry && o.layers.test(probe)) found.push(o); });
    return found;
  }

  override update(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, deltaTime?: number): void {
    const camera = this.camera, scene = this.scene;
    const mask = camera.layers.mask, background = scene.background, autoClear = renderer.autoClear;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    camera.layers.set(this.layer);
    scene.background = null;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.source);
    renderer.setClearColor(0, 0);
    renderer.clear(true, true, false);
    const members = this.members();
    const partial = members.map((o) => o.userData.bloomSource).filter((f): f is (on: boolean) => void => typeof f === 'function');
    // L9.7: a multiply sprite draws additively into the source (its glow), multiplied in the main image
    const multiplied = this.theme === 'light'
      ? members.flatMap((o) => [(o as THREE.Mesh).material].flat()).filter((m): m is THREE.Material => !!m && isSceneMultiply(m))
      : [];
    partial.forEach((f) => f(true));
    multiplied.forEach((m) => (m.blending = THREE.AdditiveBlending));
    renderer.render(scene, camera);
    multiplied.forEach((m) => (m.blending = THREE.CustomBlending));
    partial.forEach((f) => f(false));
    this.report.mask = camera.layers.mask;
    this.report.calls = renderer.info.render.calls;
    this.report.passes += 1;
    camera.layers.mask = mask;
    scene.background = background;
    renderer.setClearColor(this.clear, alpha);
    renderer.autoClear = autoClear;
    super.update(renderer, this.source, deltaTime);
    void inputBuffer;
  }

  override setSize(width: number, height: number): void {
    super.setSize(width, height);
    this.source.setSize(Math.max(1, Math.round(width * this.scale)), Math.max(1, Math.round(height * this.scale)));
  }

  override initialize(renderer: THREE.WebGLRenderer, alpha: boolean, frameBufferType: number): void {
    super.initialize(renderer, alpha, frameBufferType);
    if (frameBufferType !== undefined) this.source.texture.type = frameBufferType as THREE.TextureDataType;
  }

  override dispose(): void {
    this.source.dispose();
    super.dispose();
  }
}
