/**
 * L3.4 galaxy-centre, v3 (the owner's request of 2026-12-07; brief:
 * .scratch/jarvis-network-panel-design/rez-luminous-sphere-r3f-spec.md, reference
 * screenshots/jarvis/UI/sphere.jpeg): a luminous particle sphere at the centre, replacing v2's voxel
 * step pyramid. A dense shell of cyan-teal and aqua particles, brightest and densest along the
 * silhouette (Fresnel) so the inside reads hollow; a sparse halo of drifting dust; faint specks inside;
 * broken rings of faint blocks on three tilted orbits; a crisp white octagonal reticle facing the
 * camera. No radial streams (the brief excludes them).
 *
 * The brief is written for a sphere of radius 2 in its own scene; here every length is a share of
 * `radius`, which keeps the sphere, its halo and its blocks inside the reserved centre (0.7 world).
 * The brief's 22,000 particles are scaled to the sphere's size on screen: about 100 px across at the
 * panel camera, where 22,000 would fill solid white. The ranges are the share an agent may tune
 * without changing the form.
 */
import { defineAssetLook } from '../materials.ts';
import { g, p } from '../param.ts';

export default defineAssetLook({
  id: 'l3-galaxy-centre',
  code: 'L3.4',
  family: null,
  colours: {
    /** sphere.teal: the brief's primary bioluminescent cyan-teal #1CE8B5. */
    teal: 'sphereTeal',
    /** sphere.aqua: the brief's secondary electric aqua #00F0FF. */
    aqua: 'sphereAqua',
    /** sphere.hot: what crowded particles shift toward, and the reticle: white. */
    hot: 'sphereHot',
  },
  params: {
    /** The shell's radius, world units: inside the reserved centre (0.7) with its halo and blocks. */
    radius: p(0.44, 0.38, 0.5),
    /** The sphere's centre stands this many radii above the plane, so it floats over the hole. */
    lift: p(0.55, 0.3, 0.8),
    shell: {
      /** The brief's 18,000 to 25,000, scaled to the sphere's size on screen. */
      count: p(5200, 4000, 7000),
      /** Gaussian radial jitter, a share of the radius (the brief's ±0.08 of 2). */
      jitter: p(0.055, 0.02, 0.07),
      /** Point size, world units (the brief's 1.5 to 4.5 px at its distance): drawn at least minPx. */
      sizeWorld: p(0.0075, 0.005, 0.01),
      /** The smallest and largest per-particle scale (the brief's 1.5 to 4.5 px, as a 1 : 3 spread). */
      scaleMin: p(0.5, 0.4, 0.6),
      scaleMax: p(1.5, 1.2, 1.8),
      /** The floor and ceiling of a point on screen, CSS px. */
      minPx: p(1.1, 1, 1.5),
      maxPx: p(6, 4, 8),
      /** The brief's alpha: mix(0.12, 0.95, fresnel). */
      alphaFace: p(0.12, 0.06, 0.2),
      alphaRim: p(0.95, 0.8, 1),
      /** The brief's Fresnel exponent. */
      fresnelPower: p(1.8, 1.4, 2.4),
      /** Brightness of the shell (above 1 blooms on the high tier). */
      emission: p(1.1, 1, 2.2),
      /** The noise displacement along the normal, a share of the radius (the brief's 0.03 of 2). */
      wobble: p(0.015, 0, 0.03),
    },
    halo: {
      /** The brief's 2,500 stray particles, scaled as the shell is. */
      count: p(700, 400, 1000),
      /** From and to, as shares of the radius (the brief's 2.05 to 2.45 of 2). */
      inner: p(1.025, 1, 1.05),
      outer: p(1.225, 1.15, 1.3),
      alpha: p(0.45, 0.3, 0.6),
      /** The noise drift, a share of the radius (the brief's 0.15 of 2). */
      drift: p(0.075, 0.04, 0.1),
    },
    inner: {
      /** Specks inside the shell, instead of the brief's inner core mesh (one draw fewer, D16): the hollow's faint fill. */
      count: p(900, 500, 1400),
      /** They fill the ball up to this share of the radius (the brief's core is 1.92 of 2). */
      radius: p(0.92, 0.8, 0.96),
      alpha: p(0.3, 0.15, 0.45),
    },
    blocks: {
      /** The brief's 45 to 65 plates. */
      count: p(54, 45, 65),
      /** The plate, world units: the brief's 0.14 × 0.04 × 0.08 at radius 2, drawn larger to hold 1 px at the panel camera. */
      length: p(0.04, 0.03, 0.06),
      height: p(0.008, 0.006, 0.016),
      depth: p(0.018, 0.012, 0.032),
      /** Scale spread, per plate. */
      spread: p(0.35, 0.2, 0.5),
      /** From and to, as shares of the radius (the brief's 2.18 to 2.38 of 2). */
      inner: p(1.09, 1.06, 1.12),
      outer: p(1.19, 1.14, 1.24),
      /** The brief's opacity 0.22. */
      alpha: p(0.22, 0.15, 0.4),
      /** The share of each orbit left empty, in a few gaps, so the rings read broken. */
      gap: p(0.4, 0.25, 0.55),
    },
    /** The three orbits' tilts, degrees, and their turn, rad/s (the brief's 18 and −12, 0.18 and −0.14, and a third). */
    orbits: {
      a: { tiltX: p(18, 10, 25), tiltZ: p(-12, -20, -5), rate: p(0.18, 0.1, 0.25) },
      b: { tiltX: p(-24, -35, -15), tiltZ: p(10, 4, 16), rate: p(-0.14, -0.2, -0.08) },
      c: { tiltX: p(4, 0, 8), tiltZ: p(28, 20, 35), rate: p(0.1, 0.05, 0.15) },
    },
    reticle: {
      /** The chamfered octagon, a share of the radius (the brief's 0.72 at radius 2, a little larger to read at the panel). */
      size: p(0.5, 0.36, 0.6),
      /** Its corner bevel, a share of its size (the brief's 0.12 of 0.72). */
      bevel: p(0.17, 0.12, 0.25),
      /** The centre ×, a share of its size (the brief's 0.06 of 0.72). */
      tick: p(0.1, 0.06, 0.14),
      /** It stands this far in front of the sphere's centre, toward the camera, a share of the radius. */
      forward: p(1.1, 1, 1.3),
      widthPx: p(1.25, 1, 1.5),
      /** The brief's opacity 0.85, a faint halo. */
      alpha: p(0.85, 0.7, 0.95),
      haloAlpha: p(0.1, 0, 0.18),
      /** The damping of its turn toward the camera, per second (the brief's micro-lag). */
      follow: p(8, 4, 14),
    },
    motion: {
      /** The brief's 0.12 rad/s about y, and 0.05 rad of precession at 0.2 rad/s. */
      spin: p(0.12, 0.06, 0.18),
      precession: p(0.05, 0, 0.08),
      precessionRate: g(0.2),
      /** The halo turns at this share of the shell's rate (the brief's 0.4). */
      haloShare: g(0.4),
      /** The noise clock (the brief's uTime × 0.35). */
      noiseRate: g(0.35),
    },
    /** The brief's pulse: size × 1.08 and rim brightness, damped. */
    pulse: { size: p(0.08, 0.04, 0.12), rim: p(0.35, 0.2, 0.5), damping: p(4, 2, 8) },
  },
  fixed: {
    seed: 'galaxy-centre-sphere',
    /** Particles and blocks add up; nothing translucent writes depth. */
    blending: 'additive',
    depthWrite: false,
    /** The particles bloom on the high tier; the blocks and the reticle stay crisp. */
    bloom: true,
    pick: false,
  },
  notes: [
    'Family: none in D14 (ASSET_FAMILIES); its look report states M03, the family of the L3.2 particles, for the report\'s sake. v3 leaves the crystal roles of v2 for three D6 roles of its own: sphere.teal, sphere.aqua and sphere.hot.',
    'Draws: one Points object for the shell, the halo and the inner specks together (an attribute tells them apart), one instanced mesh for the blocks, and one kit ink for the reticle (two draws): 4. The brief\'s inner core mesh is replaced by the inner specks, so the centre costs one draw more than v2\'s pyramid on the high tier (D16). The low tier hides the halo particles (drawn at size 0 in the same call) and the reticle\'s halo: 3 draws, as v2.',
    'Motion: the shell spins and precesses, the halo turns slower and drifts in noise, the three orbits turn at their own rates, the reticle turns toward the camera with a little lag. Under reduced motion nothing moves and the reticle faces the camera at once.',
    'The mount point stays: an empty, named group at the origin with the reserved radius, beside the sphere, never its parent. No pick target.',
    'Light page theme: unchanged (the scene is painted in the scene theme, D11; the three colours are the same in both themes).',
  ],
});
