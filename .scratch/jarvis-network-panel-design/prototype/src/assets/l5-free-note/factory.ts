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
 *
 * The cyberspace redesign (v2, spec D12 and D14, family M05): facet edges of a fixed width on screen
 * (the look's lookFacetEdge chunk) at the note's D12 index, and a quieter sheen. Every number of the
 * look is in src/look/assets/l5-free-note.ts; the scroll and its bob are as they were.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, STAR_Y, type Vec3 } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { emissionOf, facetEdgeGlsl, valueOf } from '../../look/index.ts';
import type { LookAuthor, PeakSpec } from '../../look/index.ts';
import own from '../../look/assets/l5-free-note.ts';
import { billboardGlsl, facetedGeometry } from '../l5-need-glyph/facets.ts';
import { BOB, BOB_PERIOD, NOTE_SIZE, bobHeight, scrollFacets } from './form.ts';

/** One free note: its place in the notes wedge and its y-spread. */
export interface NotePlace { id: string; a: number; r: number; spread: number }

export interface FreeNoteProps extends AssetProps {
  notes: NotePlace[];
}

/** What is drawn for one note, read back from the buffers. */
export interface DrawnNote { id: string; at: Vec3; bob: number; scale: number; edge: number; opacity: number; dimmed: boolean }

const L = own.params;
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
  uniform float uEdgeEmit;   // the edge's emission
  uniform float uHighlight;  // the edge's lift when hovered, focused or legend-lit
  uniform float uSheen;      // the sheen's amplitude
  uniform float uSheetBase;  // the papyrus: base, shaded share, lift when highlighted
  uniform float uSheetShade;
  uniform float uSheetHighlight;
  uniform float uRoller;
  uniform float uEdgeWidthPx;   // the facet edge: core width and feather, in CSS pixels
  uniform float uEdgeFeatherPx;
  uniform float uPixelRatio;    // framebuffer pixels per CSS pixel
  uniform float uTime;
  uniform float uDetail;
  varying vec3 vBary;
  varying vec3 vNormal;
  varying float vPart;
  varying vec3 vForm;
  ${facetEdgeGlsl}
  void main() {
    float shade = 0.4 + 0.6 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.8, 0.5))), 0.0);
    float level = vForm.x * (1.0 + uHighlight * vForm.z);
    // a slow sheen along the edges, as if the papyrus caught the light as it bobs
    float sheen = 1.0 + uSheen * sin(uTime * 1.3 + vBary.x * 3.0) * uDetail;
    vec3 body = vPart > 0.5 ? uEdge * uRoller * shade : uPapyrus * (uSheetBase + uSheetShade * shade) * (1.0 + uSheetHighlight * vForm.z);
    level *= sheen;
    vec3 col = mix(body, uEdge * uEdgeEmit * level, lookFacetEdge(vBary, uEdgeWidthPx * uPixelRatio, uEdgeFeatherPx * uPixelRatio));
    gl_FragColor = vec4(col, vForm.y);
    #include <colorspace_fragment>
  }
`;

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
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
  const seed = notes.map((x) => seedOf(x.id));

  const geometry = facetedGeometry(scrollFacets());
  const aForm = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1) * 3), 3);
  aForm.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aForm', aForm);
  const uniforms = {
    uPapyrus: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() },
    uEdgeEmit: { value: emissionOf(L.edge) }, uHighlight: { value: L.highlight.value }, uSheen: { value: L.sheen.value * L.sheenScale.value },
    uSheetBase: { value: L.sheetBase.value }, uSheetShade: { value: L.sheetShade.value }, uSheetHighlight: { value: L.sheetHighlight.value }, uRoller: { value: L.roller.value },
    uEdgeWidthPx: { value: valueOf(L.edgeWidthPx) }, uEdgeFeatherPx: { value: valueOf(L.edgeFeatherPx) }, uPixelRatio: { value: 1 },
    uTime: { value: 0 }, uDetail: { value: 1 },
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
  // the edge keeps its width in CSS pixels: the shader measures in framebuffer pixels
  mesh.onBeforeRender = (renderer) => {
    uniforms.uPixelRatio.value = renderer.getPixelRatio();
  };
  group.add(mesh);

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    uniforms.uPapyrus.value.copy(look.colour(theme, own.colours.sheet));
    uniforms.uEdge.value.copy(look.colour(theme, own.colours.edge));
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
    if (!reduced) clock += dt;
    uniforms.uTime.value = reduced ? 0 : clock;
    uniforms.uDetail.value = state.tier === 'low' || reduced ? 0 : 1;
    legend.begin();
    for (let i = 0; i < n; i++) {
      const note = notes[i]!;
      bob[i] = reduced ? 0 : bobHeight(note.spread, clock / BOB_PERIOD + seed[i]!);
      const revealK = ignition(state as RevealState, note.a, note.r); // the reveal (L9.3), as the tool star
      const legendView = legendLook(state, { id: note.id, kind: 'note', code: 'L5.5' });
      if (revealK > 0) legend.note(note.id, legendView);
      const on = state.hover === note.id || state.focus === note.id || legendView.lit;
      const dim = legendView.level > 0;
      dimmed[i] = dim ? 1 : 0;
      const size = NOTE_SIZE * (on ? HIGHLIGHT : 1) * (0.3 + 0.7 * ease(revealK));
      const at = polar(note.a, note.r, STAR_Y + note.spread + bob[i]!);
      if (revealK > 0) mesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.identity(), s.setScalar(size)));
      else mesh.setMatrixAt(i, ZERO);
      aForm.setXYZ(i, legendView.level === 2 ? DIM.edge : legendView.level === 1 ? 0.55 : 1, legendView.level === 2 ? DIM.opacity : legendView.level === 1 ? 0.55 : 1, on ? 1 : 0);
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
  // A test seam for the redesign's check (scripts/check-21/45-glyphs.mjs), so the reported emission
  // is tied to what the shader draws: `emissionTest(e)` draws every edge at emission e with the
  // papyrus and the rollers dark, until `emissionTest(null)` puts them back. The page's own frame is
  // not run in between; nothing else changes. A function: JSON and Playwright drop it, so the probe's data reads as before.
  const kept = { edge: uniforms.uEdgeEmit.value, base: uniforms.uSheetBase.value, shade: uniforms.uSheetShade.value, roller: uniforms.uRoller.value };
  const emissionTest = (e: number | null) => {
    const off = e !== null;
    uniforms.uEdgeEmit.value = off ? e : kept.edge;
    uniforms.uSheetBase.value = off ? 0 : kept.base;
    uniforms.uSheetShade.value = off ? 0 : kept.shade;
    uniforms.uRoller.value = off ? 0 : kept.roller;
  };
  group.userData.probe = () => ({
    kind: 'note', count: n, calls: 1, size: NOTE_SIZE, base: STAR_Y, bobMax: BOB,
    notes: ids.map((id) => noteOf(id)!),
    legend: legend.report(),
    emissionTest,
  });

  // The look report (spec D12): the facet edge is the scroll's brightest mark.
  const edgePeak = (lift = 0): PeakSpec => ({ role: 'edge', colour: own.colours.edge, emission: uniforms.uEdgeEmit.value * (1 + lift), alpha: 1 });
  look.report.attach(group, (): LookAuthor => ({
    family: 'M05',
    theme: painted,
    colours: own.colours,
    peak: edgePeak(),
    states: { note: edgePeak() },
    facts: {
      edgeWidthPx: uniforms.uEdgeWidthPx.value,
      sheen: uniforms.uSheen.value,
      highlighted: look.index(edgePeak(uniforms.uHighlight.value)),
      // the sheet at its brightest (lit face-on), as a share of the reference
      sheet: look.index({ colour: own.colours.sheet, emission: L.sheetBase.value + L.sheetShade.value, alpha: 1 }),
    },
    passes: { 'free-note:notes': { lineWidthPx: uniforms.uEdgeWidthPx.value } },
  }));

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
