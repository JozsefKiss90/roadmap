/**
 * Obsidian bipyramid: the L3.5 REZ bipyramid's hull (.scratch/jarvis-network-panel-design/prototype,
 * look/assets/l3-rez-bipyramid.ts) cut from the obelisk's black glass. Eight flat faces and no chamfer,
 * so every edge is sharp: each face carries its own normal and the studio meets it as one clean sheet
 * of reflection. The surface is polished harder than the obelisk's.
 *
 * The hull is L3.5's own: equatorial corners (±A, 0, ±A), apices (0, ±H, 0), lifted by the same .20,
 * so the stone sits on the holographic grains. It is grown by `shell` so the facet grains (displaced
 * up to ±2.5σ of .009A off their face) stay just inside the glass.
 *
 * `substrate` is how much of the dark body there is. At 1 the stone is solid obsidian. Below 1 the body
 * thins but the reflections do not: the material adds its full reflected light and darkens what lies
 * behind only by `substrate` (one, one-minus-source-alpha blending), so the holographic grains show
 * through a glass that still shines. Clear, the far faces are drawn first and the near faces last, so
 * whatever is drawn between them (renderOrder 1) lies inside the stone.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { bipyramidParticles } from 'l35:bipyramid';
import type { StudioPanel } from '../asset/glass';

/** L3.5's numbers, in world units, and what the obsidian adds to them. */
export const BIPYRAMID = {
  halfWidth: 0.245,
  halfHeight: 0.445,
  lift: 0.2,
  /** How much larger than the grains' hull the glass is cut. */
  shell: 1.03,
  /** The glass: the obelisk's side-face colour, polished harder. */
  body: '#121318',
  surface: { roughness: 0.035, clearcoat: 1, clearcoatRoughness: 0.012, ior: 1.6, envMapIntensity: 1.45, specularIntensity: 1 },
  /** The body's share at rest, and when the grains show through it. */
  substrate: { solid: 1, clear: 0.14 },
  /** The far faces, seen through a clear body, reflect less than the near ones. */
  backFaces: 0.12,
} as const;

/**
 * The studio the bipyramid reflects. Each face of the stone mirrors its own part of the room, so each
 * panel is placed where a face's reflection points for a camera in front: a bright strip high in front
 * cuts across the upper front face, a tall box behind and to the right lights the upper right face, a
 * hard rim strip to the upper left draws the left edges, and two dim boxes low in front and low behind
 * keep the four lower faces apart. The boxes behind are dim: the faces that mirror them are seen at a
 * grazing angle, where the glass reflects nearly all it sees. A wide dim wash grades every face, as the obelisk's are. A panel covers only part of a face's mirror, so its edge crosses
 * the face as a sharp line of light, as on polished obsidian.
 */
export const BIPYRAMID_STUDIO: readonly StudioPanel[] = [
  { colour: '#E6EBF2', strength: 2.4, position: [-3, 15, 9], size: [9, 3.5] },
  { colour: '#E6EBF2', strength: 0.3, position: [5.5, 4, -16], size: [8, 16] },
  { colour: '#E6EBF2', strength: 3.2, position: [-13, 9, 2], size: [2, 14] },
  // A wide, dim wash in front and to the right: it grades every face from charcoal to black.
  { colour: '#C2C5CC', strength: 0.28, position: [12, 2, 12], size: [16, 24] },
  { colour: '#9EA3AD', strength: 0.7, position: [-2, -14, 9], size: [14, 4] },
  { colour: '#C2C5CC', strength: 0.16, position: [2, -6, -15], size: [10, 8] },
];

/** The eight faces, upper four then lower four, each with its own normal: the edges stay sharp. */
export function bipyramidGeometry(scale: number = BIPYRAMID.shell): THREE.BufferGeometry {
  const A = BIPYRAMID.halfWidth * scale;
  const H = BIPYRAMID.halfHeight * scale;
  const corners: THREE.Vector3Tuple[] = [
    [A, 0, A],
    [A, 0, -A],
    [-A, 0, -A],
    [-A, 0, A],
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  for (const apexY of [H, -H]) {
    const apex = new THREE.Vector3(0, apexY, 0);
    for (let f = 0; f < 4; f += 1) {
      let b = new THREE.Vector3(...corners[f]!);
      let d = new THREE.Vector3(...corners[(f + 1) % 4]!);
      const normal = b.clone().sub(apex).cross(d.clone().sub(apex)).normalize();
      const centroid = apex.clone().add(b).add(d).divideScalar(3);
      // Wound so the face looks out of the stone.
      if (normal.dot(centroid) < 0) {
        normal.negate();
        [b, d] = [d, b];
      }
      for (const v of [apex, b, d]) {
        positions.push(v.x, v.y, v.z);
        normals.push(normal.x, normal.y, normal.z);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The polished obsidian for one side of the stone, with `substrate` of its dark body. */
export function obsidianMaterial(side: THREE.Side, substrate: number): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({ color: BIPYRAMID.body, metalness: 0, side, ...BIPYRAMID.surface });
  setSubstrate(material, substrate);
  if (side === THREE.BackSide) material.envMapIntensity = BIPYRAMID.surface.envMapIntensity * BIPYRAMID.backFaces;
  return material;
}

/** Thins the body without thinning the reflections. */
export function setSubstrate(material: THREE.MeshPhysicalMaterial, substrate: number): void {
  const solid = substrate >= 1;
  material.transparent = !solid;
  material.opacity = substrate;
  material.depthWrite = solid;
  material.blending = solid ? THREE.NormalBlending : THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.needsUpdate = true;
}

/** The obsidian stone, at L3.5's lift. Clear, its far faces are drawn too, behind whatever is inside. */
export function ObsidianBipyramid({ substrate = BIPYRAMID.substrate.solid }: { substrate?: number }) {
  const geometry = useMemo(() => bipyramidGeometry(), []);
  const front = useMemo(() => obsidianMaterial(THREE.FrontSide, BIPYRAMID.substrate.solid), []);
  const back = useMemo(() => obsidianMaterial(THREE.BackSide, BIPYRAMID.substrate.clear), []);
  useEffect(() => setSubstrate(front, substrate), [front, substrate]);
  useEffect(
    () => () => {
      geometry.dispose();
      front.dispose();
      back.dispose();
    },
    [geometry, front, back],
  );
  return (
    <group position={[0, BIPYRAMID.lift, 0]}>
      {substrate < 1 && <mesh geometry={geometry} material={back} renderOrder={0} />}
      <mesh geometry={geometry} material={front} renderOrder={2} />
    </group>
  );
}

const grainVertex = /* glsl */ `
  attribute float aScale, aSeed, aKind;
  uniform float uPxPerUnit, uPixelRatio;
  varying float vSeed, vKind;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vSeed = aSeed;
    vKind = aKind;
    gl_PointSize = clamp(0.0075 * aScale * uPxPerUnit / max(-mv.z, 1e-3), 0.95, 4.0) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const grainFragment = /* glsl */ `
  uniform vec3 uAmber, uGold;
  varying float vSeed, vKind;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = vKind == 0.0 ? 0.22 : vKind == 1.0 ? 0.06 : 0.45;
    vec3 colour = mix(uAmber, uGold, vKind >= 2.0 ? 0.8 : smoothstep(0.35, 0.95, vSeed));
    gl_FragColor = vec4(colour * 1.4, alpha * exp(-d * d * 10.0));
  }
`;

/**
 * A still stand-in for the holographic one: L3.5's own point set, from its own module, in its dark
 * colours, additive, unlit and without its motion. It shows where the grains lie inside the glass.
 */
export function HolographicGrains() {
  const { geometry, material } = useMemo(() => {
    const sets = bipyramidParticles('rez-bipyramid', BIPYRAMID.halfWidth, BIPYRAMID.halfHeight);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(sets.positions, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(sets.scale, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(sets.seed, 1));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(sets.kind, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uPxPerUnit: { value: 500 },
        uPixelRatio: { value: 1 },
        uAmber: { value: new THREE.Color('#C94A0C') },
        uGold: { value: new THREE.Color('#FFAD18') },
      },
      vertexShader: grainVertex,
      fragmentShader: grainFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    return { geometry, material };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  const size = useMemo(() => new THREE.Vector2(), []);
  return (
    <points
      geometry={geometry}
      material={material}
      position={[0, BIPYRAMID.lift, 0]}
      renderOrder={1}
      onBeforeRender={(renderer, _scene, camera) => {
        material.uniforms.uPixelRatio!.value = renderer.getPixelRatio();
        renderer.getSize(size);
        material.uniforms.uPxPerUnit!.value = camera.projectionMatrix.elements[5]! * size.y * 0.5;
      }}
    />
  );
}
