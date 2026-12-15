/**
 * HOLOGRAPHIC GALAXY PANEL MOCK-UP: today's group outline (src/assets/l2-sigil-ring/outline.ts), with one
 * change. An outline named in GRAIN_OUTLINES (src/tile-grains.ts: the L2.3 dial's last lit block) draws
 * no line: its edges are light grains (src/grain-mirror.ts segmentPoints), in the outline's colour, each
 * tier's at the level today's line would have (alpha × level, at most 1). The line is still built, and
 * not drawn, so the counts the hooks read are today's. Every other outline (the L1.4 stacks') is today's.
 */
import * as THREE from 'three';
import type { SharedLook } from '../../contract.ts';
import { cubeEdgePoints, type Voxel } from '../kit/voxel.ts';
import { GroupOutline as Today, type OutlineStyle } from '@proto/assets/l2-sigil-ring/outline.ts';
import { segmentPoints } from '@holo/grain-mirror.ts';
import { GRAIN_OUTLINES } from '@holo/tile-grains.ts';

export type { OutlineStyle };

export class GroupOutline extends Today {
  private readonly grainSpec: (typeof GRAIN_OUTLINES)[keyof typeof GRAIN_OUTLINES] | undefined;
  private readonly grainName: string;
  private readonly grainStyle: OutlineStyle;
  private readonly grainLayer: number;
  private grains: ReturnType<typeof segmentPoints> | null = null;
  private grainRanges = new Map<string, [number, number]>();
  private grainLevels = new Map<string, number>();
  private grainColour = new THREE.Color();
  private grainEmission = 1;

  constructor(look: SharedLook, name: string, style: OutlineStyle, bloom: boolean) {
    super(look, name, style, bloom);
    this.grainSpec = GRAIN_OUTLINES[name as keyof typeof GRAIN_OUTLINES];
    this.grainName = name;
    this.grainStyle = style;
    this.grainLayer = look.layers.base;
  }

  override set(list: readonly { group: string; voxel: Voxel }[]) {
    super.set(list);
    if (!this.grainSpec) return;
    if (this.line) { this.line.core.visible = false; this.line.halo.visible = false; }
    this.freeGrains();
    this.grainRanges.clear();
    if (!list.length) return;
    // the same order as today's line: by group, each voxel's 12 edges
    const positions: number[] = [];
    const sorted = [...list].sort((a, b) => (a.group < b.group ? -1 : a.group > b.group ? 1 : 0));
    let width = 0;
    for (const { group, voxel } of sorted) {
      const edges = cubeEdgePoints(voxel), start = positions.length / 6;
      for (const [a, b] of edges) positions.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!);
      const seen = this.grainRanges.get(group);
      this.grainRanges.set(group, seen ? [seen[0], seen[1] + edges.length] : [start, edges.length]);
      width = Math.max(width, voxel.size);
    }
    const O = this.grainSpec.outline;
    this.grains = segmentPoints(this.grainName, positions, this.grainSpec.grains, O.perEdge.value, O.jitter.value * width);
    this.grains.points.layers.set(this.grainLayer);
    this.grains.setColour(this.grainColour, this.grainEmission);
    for (const group of this.grainRanges.keys()) this.writeGrains(group);
    this.holder.add(this.grains.points);
  }

  override setColour(colour: THREE.Color, emission: number) {
    super.setColour(colour, emission);
    this.grainColour.copy(colour);
    this.grainEmission = emission;
    this.grains?.setColour(colour, emission);
  }

  override setLevel(group: string, level: number) {
    super.setLevel(group, level);
    this.grainLevels.set(group, level);
    this.writeGrains(group);
  }

  private writeGrains(group: string) {
    const range = this.grainRanges.get(group);
    if (!this.grains || !range) return;
    this.grains.setAlpha(range[0], range[1], Math.min(1, this.grainStyle.alpha * (this.grainLevels.get(group) ?? 1)));
  }

  private freeGrains() {
    if (!this.grains) return;
    this.holder.remove(this.grains.points);
    this.grains.dispose();
    this.grains = null;
  }

  override dispose() {
    this.freeGrains();
    super.dispose();
  }
}
