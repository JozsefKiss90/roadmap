/**
 * L5.5 free-note. Pure three.js, no React.
 *
 * One InstancedMesh draws every free note (one draw call) as a small faceted papyrus scroll (form.ts):
 * a warm papyrus sheet folded down its middle between two rose rollers, with rose neon on its facet
 * edges (barycentrics in the same shader). Each scroll turns about y to face the camera and bobs
 * gently, within the room its y-spread leaves under the spread bound; under reduced motion it rests.
 *
 * States: idle, hover, focused, dimmed. Dimmed: while `isolate` names something other than this note
 * or the note kind ('note' or 'L5.5'). The live legend (ticket 16, legend-match.ts): the Note entry
 * hovered highlights every note; another entry hovered recedes them, and isolated dims them as before.
 *
 * Notes sit where the layout maths places them in the notes wedge (freeNotePositions), at STAR_Y plus
 * their y-spread plus the bob. `userData.ids` names the instances for picking; `group.userData.probe()`
 * reports what is drawn, read back from the instance buffers.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, STAR_Y, type Vec3 } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { billboardGlsl, edgeGlsl, facetedGeometry } from '../l5-need-glyph/facets.ts';
import { BOB, BOB_PERIOD, NOTE_SIZE, bobHeight, scrollFacets } from './form.ts';

/** One free note: its place in the notes wedge and its y-spread. */
export interface NotePlace { id: string; a: number; r: number; spread: number }

export interface FreeNoteProps extends AssetProps {
  notes: NotePlace[];
}

/** What is drawn for one note, read back from the buffers. */
export interface DrawnNote { id: string; at: Vec3; bob: number; scale: number; edge: number; opacity: number; dimmed: boolean }

const HIGHLIGHT = 1.35;
const DIM = { opacity: 0.28, edge: 0.35 } as const;

const vertex = /* glsl */ `
  attribute vec3 bary;
  attribute float aPart;
  attribute vec3 aForm;  // edge, opacity, highlight
  varying vec3 vBary;
  varying vec3 vNormal;
  varying float vPart;
  varying vec3 vForm;
  void main() {
    ${billboardGlsl}
    vNormal = face * normal;
    vBary = bary;
    vPart = aPart;
    vForm = aForm;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(face * position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uPapyrus;
  uniform vec3 uEdge;
  uniform float uNeon;
  uniform float uGlow;
  uniform float uTime;
  uniform float uDetail;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying float vPart;
  varying vec3 vForm;
  ${edgeGlsl}
  void main() {
    float shade = 0.4 + 0.6 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.8, 0.5))), 0.0);
    float level = vForm.x * (1.0 + 0.5 * vForm.z);
    // a slow sheen along the edges, as if the papyrus caught the light as it bobs
    float sheen = 1.0 + 0.12 * sin(uTime * 1.3 + vBary.x * 3.0) * uDetail;
    vec3 body = vPart > 0.5 ? uEdge * 0.3 * shade : uPapyrus * (0.3 + 0.4 * shade) * (1.0 + 0.3 * vForm.z);
    level *= sheen;
    vec3 col = mix(body, uEdge * uNeon * level, edgeLine(vBary, 0.05));
    gl_FragColor = vec4(col, vForm.y);
    #include <colorspace_fragment>
  }
`;

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sweepOf = (a: number) => ((((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 0.9 + 0.1;
const seedOf = (id: string) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};

export const createFreeNote: AssetFactory<FreeNoteProps> = (props, look) => {
  const group = new THREE.Group();
  group.name = 'l5-free-note';
  const notes = props.notes;
  const n = notes.length;
  const ids = notes.map((x) => x.id);
  const indexOf = new Map(ids.map((id, i) => [id, i]));
  const sweep = notes.map((x) => sweepOf(x.a));
  const seed = notes.map((x) => seedOf(x.id));

  const geometry = facetedGeometry(scrollFacets());
  const aForm = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1) * 3), 3);
  aForm.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aForm', aForm);
  const uniforms = {
    uPapyrus: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() },
    uNeon: { value: look.emissive.neon }, uGlow: { value: look.emissive.glow }, uTime: { value: 0 }, uDetail: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    name: 'free-note:scroll', uniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: true, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
  mesh.name = 'free-note:notes';
  mesh.count = n;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.userData.ids = ids;
  mesh.layers.enable(look.layers.bloom);
  group.add(mesh);

  const setTheme = (theme: Theme) => {
    uniforms.uPapyrus.value.copy(look.colour(theme, 'kindNoteCore'));
    uniforms.uEdge.value.copy(look.colour(theme, 'kindNoteEdge'));
  };
  setTheme(props.theme);

  const bob = new Float32Array(n);
  const dimmed = new Uint8Array(n);
  let clock = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const legend = legendRecorder();

  function update(dt: number, state: AssetState) {
    const reduced = state.reduced;
    const reveal = (state as AssetState & { reveal?: number }).reveal;
    if (!reduced) clock += dt;
    uniforms.uTime.value = reduced ? 0 : clock;
    uniforms.uDetail.value = state.tier === 'low' || reduced ? 0 : 1;
    legend.begin();
    for (let i = 0; i < n; i++) {
      const note = notes[i]!;
      bob[i] = reduced ? 0 : bobHeight(note.spread, clock / BOB_PERIOD + seed[i]!);
      const revealK = reveal === undefined || reduced ? 1 : clamp01((reveal * 1.35 - sweep[i]!) / 0.18);
      const look = legendLook(state, { id: note.id, kind: 'note', code: 'L5.5' });
      if (revealK > 0) legend.note(note.id, look);
      const on = state.hover === note.id || state.focus === note.id || look.lit;
      const dim = look.level > 0;
      dimmed[i] = dim ? 1 : 0;
      const size = NOTE_SIZE * (on ? HIGHLIGHT : 1) * (0.3 + 0.7 * ease(revealK));
      const at = polar(note.a, note.r, STAR_Y + note.spread + bob[i]!);
      if (revealK > 0) mesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(size)));
      else mesh.setMatrixAt(i, ZERO);
      aForm.setXYZ(i, look.level === 2 ? DIM.edge : look.level === 1 ? 0.55 : 1, look.level === 2 ? DIM.opacity : look.level === 1 ? 0.55 : 1, on ? 1 : 0);
    }
    legend.end();
    mesh.instanceMatrix.needsUpdate = true;
    aForm.needsUpdate = true;
    mesh.boundingSphere = null;
  }

  function noteOf(id: string): DrawnNote | null {
    const i = indexOf.get(id);
    if (i === undefined) return null;
    mesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const scale = Math.hypot(m.elements[0]!, m.elements[1]!, m.elements[2]!) / NOTE_SIZE;
    return { id, at: [p.x, p.y, p.z], bob: bob[i]!, scale, edge: aForm.getX(i), opacity: aForm.getY(i), dimmed: dimmed[i] === 1 };
  }
  group.userData.formOf = noteOf;
  group.userData.probe = () => ({
    kind: 'note', count: n, calls: 1, size: NOTE_SIZE, base: STAR_Y, bobMax: BOB,
    notes: ids.map((id) => noteOf(id)!),
    legend: legend.report(),
  });

  return {
    group,
    update,
    setTheme,
    pick: [mesh],
    dispose() {
      group.clear();
      geometry.dispose();
      material.dispose();
    },
  };
};
