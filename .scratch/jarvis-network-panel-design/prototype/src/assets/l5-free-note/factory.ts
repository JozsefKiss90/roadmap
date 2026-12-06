/**
 * L5.5 free-note. Pure three.js, no React.
 *
 * Spec revision 3 (ticket 37), `[designed: 37]`: the direction frame has no free note, so it is
 * designed in the frame's language: a flat wire square tile with one folded corner (form.ts), lying on
 * the disc at the note's place, in `hud.text` at 0.8. Every note's wire is ONE line object of
 * `look.lines` (one colour group: two draw calls, the cores and the halo); the segments' places and
 * styles are written into that one geometry as the state changes. Each note bobs gently, within the
 * room its y-spread leaves under the spread bound; under reduced motion it rests.
 *
 * States: idle, hover, focused, dimmed. Hover and focus grow the tile and lift its wire. The live
 * legend (ticket 16, legend-match.ts): the Note entry hovered lights every note; another entry
 * hovered recedes them, and another kind isolated dims them. The reveal (L9.3) grows each note in.
 *
 * Notes sit where the layout maths places them in the notes wedge (freeNotePositions), at STAR_Y plus
 * their y-spread plus the bob. Picking: an instanced flat box per note that is never drawn (`visible`
 * false; the raycaster does not read it), whose `userData.ids` names the instances.
 * `group.userData.probe()` reports what is drawn, read back from the line's own buffers.
 */
import * as THREE from 'three';
import type { InterleavedBufferAttribute } from 'three';
import type { AssetFactory, AssetProps, AssetState, Theme } from '../../contract.ts';
import { polar, STAR_Y, type Vec3 } from '../../layout/index.ts';
import { legendLook, legendRecorder } from '../../legend-match.ts';
import { ignition, type RevealState } from '../../effects/l9-reveal-sequence/timeline.ts';
import { valueOf } from '../../look/index.ts';
import type { LookAuthor, PeakSpec, SegmentStyle } from '../../look/index.ts';
import own from '../../look/assets/l5-free-note.ts';
import { reveal } from '../kit/reveal.ts';
import { BOB, BOB_PERIOD, bobHeight, noteStyle, noteTileSegments } from './form.ts';

/** One free note: its place in the notes wedge and its y-spread. */
export interface NotePlace { id: string; a: number; r: number; spread: number }

export interface FreeNoteProps extends AssetProps {
  notes: NotePlace[];
}

/** What is drawn for one note, read back from the buffers. */
export interface DrawnNote {
  id: string; at: Vec3; bob: number;
  /** Drawn size over the resting size (0 when not shown). */
  scale: number;
  /** The outline's alpha and halo alpha as drawn. */
  alpha: number; haloAlpha: number;
  /** The legend's share of every alpha: 1, or below it when receded or dimmed. */
  opacity: number;
  dimmed: boolean;
}

const L = own.params;
const HALF = valueOf(L.halfSize), FOLD = valueOf(L.fold), HIGHLIGHT = valueOf(L.highlight);
/** Segments a note: five outline edges, then the fold's two. */
const OUTLINE = 5, PER = 7;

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

  // ---------- the wire: one line object for every note ----------
  const hiddenStyle: SegmentStyle = { widthPx: valueOf(L.widthPx), alpha: 0, haloAlpha: 0, capped: false };
  const count = Math.max(n, 1) * PER;
  const line = look.lines.create({
    name: 'free-note', coreName: 'wires', haloName: 'glow',
    positions: new Array(count * 6).fill(0),
    // the peak the line reports (and its material's linewidth) is the widest and brightest a note draws
    styles: Array.from({ length: count }, (_, i) => (i === 0 ? { widthPx: valueOf(L.widthPx), alpha: valueOf(L.onAlpha), haloAlpha: valueOf(L.onHaloAlpha), capped: false } : hiddenStyle)),
    haloScale: valueOf(L.haloScale), filterPx: valueOf(L.filterPx), encodedAlphaPower: valueOf(L.encodedAlphaPower),
    layer: 0,
  });
  line.core.frustumCulled = false;
  line.halo.frustumCulled = false;
  group.add(line.core, line.halo);
  // The bob's clock, which the line's shader does not read: the bob moves the segments in the
  // geometry, and the motion signature (contract.ts) reads uniforms and transforms, not buffers.
  const clockUniform = { value: 0 };
  for (const object of [line.core, line.halo]) (object.material as THREE.ShaderMaterial).uniforms.uBobClock = clockUniform;
  const start = line.geometry.getAttribute('instanceStart') as InterleavedBufferAttribute;
  const positions = start.data.array as Float32Array;
  const styleAttribute = line.geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
  const styles = styleAttribute.array as Float32Array;

  // ---------- picking: an instanced flat box per note, never drawn ----------
  const pickGeometry = new THREE.BoxGeometry(2 * HALF, HALF * 0.5, 2 * HALF);
  const pickMaterial = new THREE.MeshBasicMaterial({ name: 'free-note:pick' });
  const pickMesh = new THREE.InstancedMesh(pickGeometry, pickMaterial, Math.max(n, 1));
  pickMesh.name = 'free-note:notes'; // the pick target's name, as the anchor baseline holds it (AC-1)
  pickMesh.count = n;
  pickMesh.visible = false;
  pickMesh.frustumCulled = false;
  pickMesh.userData.ids = ids;
  group.add(pickMesh);

  let painted: Theme = props.theme;
  const setTheme = (theme: Theme) => {
    painted = theme;
    line.setColour(look.colour(theme, own.colours.wire), 1);
  };
  setTheme(props.theme);

  const bob = new Float32Array(n);
  const dimmed = new Uint8Array(n);
  const share = new Float32Array(n).fill(1);
  const centre = Array.from({ length: n }, (): Vec3 => [0, 0, 0]);
  let clock = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const legend = legendRecorder();

  function update(dt: number, state: AssetState) {
    const reduced = state.reduced;
    if (!reduced) clock += dt;
    clockUniform.value = reduced ? 0 : clock;
    legend.begin();
    for (let i = 0; i < n; i++) {
      const note = notes[i]!;
      bob[i] = reduced ? 0 : bobHeight(note.spread, clock / BOB_PERIOD + seed[i]!);
      const revealK = ignition(state as RevealState, note.a, note.r); // the reveal (L9.3), as the tool star
      const legendView = legendLook(state, { id: note.id, kind: 'note', code: 'L5.5' });
      if (revealK > 0) legend.note(note.id, legendView);
      const on = state.hover === note.id || state.focus === note.id || legendView.lit;
      const level = legendView.level === 2 ? 2 : legendView.level === 1 ? 1 : 0;
      dimmed[i] = level > 0 ? 1 : 0;
      share[i] = level === 2 ? valueOf(L.dim) : level === 1 ? valueOf(L.recede) : 1;
      const k = revealK > 0 ? (on ? HIGHLIGHT : 1) * reveal(revealK, valueOf(L.revealFloor)) : 0;
      const at = polar(note.a, note.r, STAR_Y + note.spread + bob[i]!);
      centre[i] = at;
      const style = noteStyle(on, level, L);
      const shown = k > 0 ? 1 : 0;
      noteTileSegments(at, HALF * k, FOLD).forEach((seg, j) => {
        positions.set([seg[0][0], seg[0][1], seg[0][2], seg[1][0], seg[1][1], seg[1][2]], (i * PER + j) * 6);
        styles.set([style.widthPx, (j < OUTLINE ? style.alpha : style.foldAlpha) * shown, style.haloAlpha * shown, 0], (i * PER + j) * 4);
      });
      if (k > 0) pickMesh.setMatrixAt(i, m.compose(p.set(at[0], at[1], at[2]), q.setFromAxisAngle(up, Math.atan2(at[0], at[2])), s.setScalar(k)));
      else pickMesh.setMatrixAt(i, ZERO);
    }
    legend.end();
    start.data.needsUpdate = true;
    styleAttribute.needsUpdate = true;
    pickMesh.instanceMatrix.needsUpdate = true;
    pickMesh.boundingSphere = null;
  }

  function noteOf(id: string): DrawnNote | null {
    const i = indexOf.get(id);
    if (i === undefined) return null;
    // the centre is the midpoint of the tile's whole diagonal: the first outline edge's start and the fourth's end
    const o = i * PER * 6;
    const a = [positions[o]!, positions[o + 1]!, positions[o + 2]!];
    const b = [positions[o + 3]!, positions[o + 4]!, positions[o + 5]!];
    const side = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!);
    return {
      id, at: centre[i]!, bob: bob[i]!, scale: side / (2 * HALF),
      alpha: styles[i * PER * 4 + 1]!, haloAlpha: styles[i * PER * 4 + 2]!, opacity: share[i]!, dimmed: dimmed[i] === 1,
    };
  }
  group.userData.formOf = noteOf;
  group.userData.probe = () => ({
    kind: 'note', count: n, calls: 2, size: HALF, base: STAR_Y, bobMax: BOB,
    notes: ids.map((id) => noteOf(id)!),
    legend: legend.report(),
  });

  // The look report: the wire is the note's brightest mark.
  const peakAt = (alpha: number): PeakSpec => ({ role: 'wire', colour: own.colours.wire, emission: 1, alpha });
  look.report.attach(group, (): LookAuthor => ({
    family: 'M05',
    theme: painted,
    colours: own.colours,
    linePath: 'fat',
    peak: peakAt(valueOf(L.alpha)),
    states: { note: peakAt(valueOf(L.alpha)) },
    facts: {
      kit: 'look.lines',
      widthPx: valueOf(L.widthPx),
      fold: FOLD,
      highlighted: look.index(peakAt(valueOf(L.onAlpha))),
    },
  }));

  return {
    group,
    update,
    setTheme,
    pick: [pickMesh],
    dispose() {
      group.clear();
      line.dispose();
      pickGeometry.dispose();
      pickMaterial.dispose();
    },
  };
};
