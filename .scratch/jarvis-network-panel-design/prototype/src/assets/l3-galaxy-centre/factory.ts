/**
 * L3.4 galaxy-centre, v2 (spec revision 3, D8 and ruling R3; ticket 33): the centre of the direction
 * frame, ported from the S0 drawing `centreCore`. A translucent voxel step pyramid at the origin:
 * layers of 5 × 5, 3 × 3 and 1 × 1 cubes (the kit's shaded voxels, one instanced draw) in
 * crystal.tint, each with its 12 outline edges in crystal.edge (one kit ink, two draws), brighter at
 * the top.
 *
 * The mount point stays: an empty, named group at the origin with the reserved radius
 * (`userData.reservedRadius`), beside the pyramid, never its parent. The meta prototype's stand-in
 * mounts the same group (`createMountPoint`). No pick target, no motion, no states [designed: 33].
 * Its numbers are in src/look/assets/l3-galaxy-centre.ts.
 */
import * as THREE from 'three';
import type { AssetFactory, AssetProps, Theme } from '../../contract.ts';
import { CENTRE_RADIUS_WORLD } from '../../layout/index.ts';
import own from '../../look/assets/l3-galaxy-centre.ts';
import type { LookAuthor } from '../../look/index.ts';
import { drawInks, Ink } from '../kit/ink.ts';
import { cubeEdges, voxels, type Voxel } from '../kit/voxel.ts';

/** The name of the empty group at the Galaxy Centre: the mount point. */
export const MOUNT_NAME = 'galaxy-centre-mount';

/** The empty, named mount point at the origin, with the reserved radius. */
export function createMountPoint(): THREE.Group {
  const mount = new THREE.Group();
  mount.name = MOUNT_NAME;
  mount.userData = { reservedRadius: CENTRE_RADIUS_WORLD };
  return mount;
}

const P = own.params;

/** The pyramid's cubes, bottom layer first: centred on the origin, standing on the plane. */
export function pyramidVoxels(colour: THREE.ColorRepresentation): { voxel: Voxel; top: boolean }[] {
  const s = P.cube.value, out: { voxel: Voxel; top: boolean }[] = [];
  const layers = [P.layers.bottom.value, P.layers.middle.value, P.layers.top.value];
  layers.forEach((n, level) => {
    for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
      out.push({ voxel: { at: [(i - (n - 1) / 2) * s, s * (level + 0.5), (j - (n - 1) / 2) * s], size: s * P.drawn.value, colour }, top: level === layers.length - 1 });
    }
  });
  return out;
}

export const createGalaxyCentre: AssetFactory<AssetProps> = (props, look) => {
  const cubes = pyramidVoxels(look.colour(props.theme, own.colours.face));
  const blocks = voxels('galaxy-centre:pyramid', cubes.map((c) => c.voxel), P.faceAlpha.value);
  blocks.mesh.layers.set(look.layers.base);
  const edges = new Ink(look.colour(props.theme, own.colours.edge), P.edges.emission.value);
  for (const c of cubes) cubeEdges(edges, c.voxel, P.edges.widthPx.value, c.top ? P.edges.alphaTop.value : P.edges.alphaBelow.value, P.edges.haloAlpha.value);
  const [outline] = drawInks('galaxy-centre:edges', [edges], { layer: look.layers.base });

  const group = new THREE.Group();
  group.name = 'l3-galaxy-centre';
  group.add(createMountPoint(), blocks.mesh, outline!.core, outline!.halo);

  let theme: Theme = props.theme;
  const setTheme = (next: Theme) => {
    theme = next;
    const face = look.colour(next, own.colours.face);
    for (let i = 0; i < blocks.mesh.count; i += 1) blocks.mesh.setColorAt(i, face);
    if (blocks.mesh.instanceColor) blocks.mesh.instanceColor.needsUpdate = true;
    outline!.setColour(look.colour(next, own.colours.edge), P.edges.emission.value);
  };
  setTheme(props.theme);

  look.report.attach(group, (): LookAuthor => ({
    family: 'M04',
    theme,
    colours: own.colours,
    peak: { role: 'top cube outline', colour: own.colours.edge, emission: P.edges.emission.value, alpha: P.edges.alphaTop.value },
    states: {
      face: { role: 'cube face', colour: own.colours.face, emission: 1, alpha: P.faceAlpha.value },
      edgeBelow: { role: 'cube outline below the top', colour: own.colours.edge, emission: P.edges.emission.value, alpha: P.edges.alphaBelow.value },
    },
    facts: { cubes: cubes.length, cube: P.cube.value, faceAlpha: P.faceAlpha.value, reservedRadius: CENTRE_RADIUS_WORLD, pick: false },
  }));

  return {
    group,
    update() {},
    setTheme,
    dispose() {
      group.clear();
      blocks.dispose();
      outline!.dispose();
    },
  };
};
