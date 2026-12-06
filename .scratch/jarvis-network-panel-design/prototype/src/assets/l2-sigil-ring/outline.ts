/**
 * The voxel outlines of the block dial (L2.3) and the tier stacks (L1.4): every outlined voxel's 12
 * edges as ONE vector line (look.lines, two draws: cores and halo), in one colour, with a level per
 * group (a tier), so a hovered tier's outlines brighten without a draw call more.
 *
 * The line is rebuilt only when the set of outlined voxels changes (a data state with other counts);
 * a level change rewrites the alphas of that group's segments in place.
 */
import * as THREE from 'three';
import type { SharedLook } from '../../contract.ts';
import type { VectorLine } from '../../look/lines.ts';
import { cubeEdgePoints, type Voxel } from '../kit/voxel.ts';

export interface OutlineStyle {
  widthPx: number;
  alpha: number;
  haloAlpha: number;
  /** The kit ink's vector-line settings, from the calling asset's look: halo width, coverage filter, encoded alpha lift. */
  haloScale: number;
  filterPx: number;
  encodedAlphaPower: number;
}

export class GroupOutline {
  readonly holder = new THREE.Group();
  line: VectorLine | null = null;
  private ranges = new Map<string, [number, number]>();
  private levels = new Map<string, number>();
  private readonly look: SharedLook;
  private readonly name: string;
  private readonly style: OutlineStyle;
  private readonly bloom: boolean;
  private colour = new THREE.Color();
  private emission = 1;

  constructor(look: SharedLook, name: string, style: OutlineStyle, bloom: boolean) {
    this.look = look;
    this.name = name;
    this.style = style;
    this.bloom = bloom;
    this.holder.name = `${name}:holder`;
  }

  /** Rebuilds the line round these voxels, each in its group. */
  set(list: readonly { group: string; voxel: Voxel }[]) {
    this.free();
    this.ranges.clear();
    if (!list.length) return;
    const positions: number[] = [];
    const sorted = [...list].sort((a, b) => (a.group < b.group ? -1 : a.group > b.group ? 1 : 0));
    for (const { group, voxel } of sorted) {
      const edges = cubeEdgePoints(voxel);
      const start = positions.length / 6;
      for (const [a, b] of edges) positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!);
      const seen = this.ranges.get(group);
      this.ranges.set(group, seen ? [seen[0], seen[1] + edges.length] : [start, edges.length]);
    }
    const count = positions.length / 6;
    const s = this.style;
    const line = this.look.lines.create({
      name: this.name, coreName: `${this.name}:core`, haloName: `${this.name}:halo`,
      positions, styles: Array.from({ length: count }, () => ({ widthPx: s.widthPx, alpha: s.alpha, haloAlpha: s.haloAlpha, capped: false })),
      haloScale: s.haloScale, filterPx: s.filterPx, encodedAlphaPower: s.encodedAlphaPower, layer: this.look.layers.base,
    });
    if (this.bloom) for (const o of [line.core, line.halo]) o.layers.enable(this.look.layers.bloom);
    line.setColour(this.colour, this.emission);
    this.line = line;
    this.holder.add(line.core, line.halo);
    for (const [group, level] of this.levels) this.write(group, level);
  }

  setColour(colour: THREE.Color, emission: number) {
    this.colour.copy(colour);
    this.emission = emission;
    this.line?.setColour(this.colour, emission);
  }

  /** Multiplies a group's alphas by `level` (1 at rest); each stays at most 1. */
  setLevel(group: string, level: number) {
    if (this.levels.get(group) === level) return;
    this.levels.set(group, level);
    this.write(group, level);
  }

  /** The level a group is drawn at now. */
  level(group: string): number {
    return this.levels.get(group) ?? 1;
  }

  private write(group: string, level: number) {
    const range = this.ranges.get(group);
    if (!this.line || !range) return;
    const attribute = this.line.geometry.getAttribute('instanceStyle') as THREE.InstancedBufferAttribute;
    for (let i = range[0]; i < range[0] + range[1]; i += 1) {
      attribute.setY(i, Math.min(1, this.style.alpha * level));
      attribute.setZ(i, Math.min(1, this.style.haloAlpha * level));
    }
    attribute.needsUpdate = true;
  }

  /** Segments drawn now. */
  get segments(): number {
    return [...this.ranges.values()].reduce((n, [, c]) => n + c, 0);
  }

  private free() {
    if (!this.line) return;
    this.holder.remove(this.line.core, this.line.halo);
    this.line.dispose();
    this.line = null;
  }

  dispose() {
    this.free();
  }
}
