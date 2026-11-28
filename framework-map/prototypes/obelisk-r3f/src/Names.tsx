/**
 * Names: the names the production map stands over what is focused (its src/labels.ts).
 *
 * - Over a focused tier: the names of its clusters, as a staircase above the plate. Each stands on a
 *   leader line that rises from its cell's back left corner.
 * - Over a focused cluster: the names of its tools, as a list in columns above the cell, each with
 *   the icon of its kind and, where the tool is gated, its gate badge. A bracket runs along the
 *   cell's back edge, with a stem up to the list.
 *
 * The sizes, the gaps and the arithmetic are the production map's. Every name keeps its size on
 * screen and faces the camera: it is anchored to a point of the stack and set off from it in pixels.
 * A click on a cluster's name goes to the cluster, and on a tool's name selects the tool.
 */
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LineBasicMaterial, LineSegments, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import type { Mesh, PerspectiveCamera } from 'three';
import data from 'virtual:obelisk-data';
import { pixelsPerTangent } from '../../../src/camera';
import { drawKindIcon } from '../../../src/icons';
import { listLayout, nameCap, staircaseRise } from '../../../src/label-layout';
import type { WindowSize } from '../../../src/page-layout';
import { TOKENS } from './spec';
import { constants, frameAt, namesShownAt, roomAt, toolListAt } from './stage';
import type { Stage } from './stage';
import { emphasised, goCluster, useView } from './store';
import { tileCorner } from './tiles';

const NAME_FACE = '"Geist", system-ui, sans-serif';
const TAG_FACE = '"Geist Mono", ui-monospace, monospace';
/** How many canvas pixels a name is drawn with for each pixel it takes on screen. */
const DENSITY = 3;
/** Names stand above their plate or cell, so they are drawn over whatever lies behind them. */
const OVER_THE_STACK = 6;

const probe = document.createElement('canvas').getContext('2d')!;
function widthOf(text: string, font: string, spacing = '0px'): number {
  probe.font = font;
  probe.letterSpacing = spacing;
  return probe.measureText(text).width;
}

/** A name on screen: a picture of so many pixels, set off from a point of the stack. */
interface Plaque {
  key: string;
  texture: CanvasTexture;
  width: number;
  height: number;
  anchor: Vector3;
  /** From the anchor to the picture's left edge and to its foot, in pixels to the right and up. */
  dx: number;
  dy: number;
  press: () => void;
}

function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * DENSITY);
  canvas.height = Math.ceil(height * DENSITY);
  const context = canvas.getContext('2d')!;
  context.scale(DENSITY, DENSITY);
  context.textBaseline = 'middle';
  return { canvas, context };
}

function textureOf(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** A unit square that hangs from its lower left corner. */
const FACE = new PlaneGeometry(1, 1).translate(0.5, 0.5, 0);

/** Draws the plaques, each where its anchor is seen, at its own size. `shift` moves them all across, in pixels. */
function Plaques({ plaques, size, shift }: { plaques: Plaque[]; size: WindowSize; shift?: (left: number, right: number) => number }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const gl = useThree((state) => state.gl);
  const canvas = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const materials = useMemo(
    () => plaques.map((plaque) => new MeshBasicMaterial({ map: plaque.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })),
    [plaques],
  );
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);
  useEffect(() => () => plaques.forEach((plaque) => plaque.texture.dispose()), [plaques]);
  useLayoutEffect(() => invalidate(), [plaques, invalidate]);
  useEffect(() => () => void (gl.domElement.style.cursor = ''), [gl]);

  const meshes = useRef<(Mesh | null)[]>([]);
  const right = useMemo(() => new Vector3(), []);
  const up = useMemo(() => new Vector3(), []);
  const forward = useMemo(() => new Vector3(), []);
  const seen = useMemo(() => new Vector3(), []);
  const pixelsPerTan = pixelsPerTangent(frameAt(size).frame.height, constants.fieldOfViewDegrees);
  useFrame(() => {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.getWorldDirection(forward);
    const unitsPerPixelAt = (point: Vector3): number => seen.copy(point).sub(camera.position).dot(forward) / pixelsPerTan;
    let across = 0;
    if (shift) {
      // Where the names stand in the window, from their left edge to their right one.
      let left = Infinity;
      let rightmost = -Infinity;
      for (const plaque of plaques) {
        const at = tileCorner.x + ((seen.copy(plaque.anchor).project(camera).x + 1) / 2) * canvas.width + plaque.dx;
        left = Math.min(left, at);
        rightmost = Math.max(rightmost, at + plaque.width);
      }
      across = shift(left, rightmost);
    }
    plaques.forEach((plaque, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      const unitsPerPixel = unitsPerPixelAt(plaque.anchor);
      mesh.position
        .copy(plaque.anchor)
        .addScaledVector(right, (plaque.dx + across) * unitsPerPixel)
        .addScaledVector(up, plaque.dy * unitsPerPixel);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.set(plaque.width * unitsPerPixel, plaque.height * unitsPerPixel, 1);
    });
  });

  const press = (event: ThreeEvent<MouseEvent>, plaque: Plaque): void => {
    if (event.delta > constants.clickSlopPx) return;
    event.stopPropagation();
    plaque.press();
  };
  return (
    <>
      {plaques.map((plaque, i) => (
        <mesh
          key={plaque.key}
          ref={(mesh) => void (meshes.current[i] = mesh)}
          geometry={FACE}
          material={materials[i]}
          renderOrder={OVER_THE_STACK}
          frustumCulled={false}
          onClick={(event) => press(event, plaque)}
          onPointerOver={() => void (gl.domElement.style.cursor = 'pointer')}
          onPointerOut={() => void (gl.domElement.style.cursor = '')}
        />
      ))}
    </>
  );
}

/** The names of a focused tier's clusters: a staircase above its plate, each on a leader from its cell's back left corner. */
function ClusterNames({ stage, size, tier }: { stage: Stage; size: WindowSize; tier: string }) {
  const plaques = useMemo<Plaque[]>(() => {
    const cells = stage.layout.cells.filter((cell) => cell.tier === tier).sort((a, b) => a.x - b.x);
    const font = `600 ${constants.clusterNamePx}px ${NAME_FACE}`;
    return cells.map((cell, position) => {
      const rise = staircaseRise(position, cells.length, constants.clusterRowPx, constants.clusterNameGapPx);
      const name = data.clusters[cell.cluster]!.label;
      const width = constants.clusterNameIndentPx + Math.ceil(widthOf(name, font)) + 2;
      // The leader runs from the cell's corner up the left side of the name, so the picture reaches down to the corner.
      const height = rise + constants.clusterRowPx;
      const { canvas, context } = canvasOf(width, height);
      context.fillStyle = TOKENS.muted;
      context.fillRect(0, height - rise - constants.clusterNamePx - 1, 1, rise + constants.clusterNamePx + 1);
      context.font = font;
      context.fillStyle = TOKENS.ink;
      context.fillText(name, constants.clusterNameIndentPx, height - rise - constants.clusterNamePx * 0.55);
      return {
        key: cell.cluster,
        texture: textureOf(canvas),
        width,
        height,
        anchor: new Vector3(cell.x - cell.width / 2, cell.y, cell.z - cell.depth / 2),
        dx: 0,
        dy: 0,
        press: () => goCluster(cell.cluster),
      };
    });
  }, [stage, tier]);
  return <Plaques plaques={plaques} size={size} />;
}

/** A name cut to about a part of its length, with an ellipsis. */
function cut(label: string, part: number): string {
  const letters = Array.from(label);
  return `${letters.slice(0, Math.max(1, Math.floor(letters.length * part) - 1)).join('').trimEnd()}…`;
}

/** The names of a focused cluster's tools: a list in columns above its cell, in the order its grid is filled. */
function ToolNames({ stage, size, cluster, card }: { stage: Stage; size: WindowSize; cluster: string; card: boolean }) {
  const view = useView();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const cell = stage.layout.cells.find((each) => each.cluster === cluster);
  const room = roomAt(size, card);
  const listRoom = room.right - room.left - 2 * constants.listEdgePx;
  // The list's shape is the one the camera's place kept room for.
  const fitted = toolListAt(size, card, cluster);
  const mostRows = fitted?.mostRows ?? constants.toolListMostRows;
  const leastNamePx = fitted?.leastNamePx ?? constants.toolNameLeastPx;
  const columnGapPx = fitted?.columnGapPx ?? constants.toolColumnGapPx;

  const plaques = useMemo<Plaque[]>(() => {
    if (!cell) return [];
    const tools = stage.layout.marks.filter((mark) => mark.cluster === cluster).map((mark) => mark.tool);
    const nameFont = `500 ${constants.toolNamePx}px ${NAME_FACE}`;
    const badgeFont = `400 ${constants.tagPx}px ${TAG_FACE}`;
    const nameLeft = constants.toolIconPx + constants.toolPartGapPx;
    const rows = tools.map((tool) => {
      const facts = data.tools[tool]!;
      const badge = facts.badge?.toUpperCase() ?? null;
      // A badge is its word with four pixels of clear space at each side, inside a one-pixel border.
      const badgeWidth = badge ? Math.ceil(widthOf(badge, badgeFont)) + 10 : 0;
      return { tool, facts, text: facts.label, badge, badgeWidth, extra: nameLeft + (badge ? constants.toolBadgeGapPx + badgeWidth : 0) };
    });
    // The longest names are cut short where the list is wider than its room.
    for (let pass = 0; pass < 4; pass += 1) {
      const names = rows.map((row) => widthOf(row.text, nameFont));
      const cap = nameCap(names, rows.map((row) => row.extra), mostRows, columnGapPx, listRoom, leastNamePx);
      const tooLong = rows.filter((_row, i) => names[i]! > cap + 0.5);
      if (tooLong.length === 0) break;
      for (const row of tooLong) row.text = cut(row.text, cap / widthOf(row.text, nameFont));
    }
    const widths = rows.map((row) => Math.ceil(widthOf(row.text, nameFont)) + 1 + row.extra);
    const list = listLayout(widths, mostRows, constants.toolRowPx, columnGapPx);
    // The badges of a column start on one line, set by the widest badge in it.
    const widestBadgeAt = new Map<number, number>();
    rows.forEach((row, i) => widestBadgeAt.set(list.slots[i]!.x, Math.max(widestBadgeAt.get(list.slots[i]!.x) ?? 0, row.badgeWidth)));
    const shown = { only: view.only, lens: view.lens, filters: view.filters };
    const anchor = new Vector3(cell.x, cell.y, cell.z - cell.depth / 2);
    return rows.map((row, i) => {
      const slot = list.slots[i]!;
      const width = list.columnWidths[i]!;
      const height = constants.toolRowPx;
      const { canvas, context } = canvasOf(width, height);
      context.drawImage(drawKindIcon(row.facts.icon, constants.toolIconPx * DENSITY, TOKENS.muted), 0, (height - constants.toolIconPx) / 2, constants.toolIconPx, constants.toolIconPx);
      context.font = nameFont;
      // The selected tool's name has the accent, and a name the lens or the filters leave out the colour of a tag.
      context.fillStyle = row.tool === view.selected ? TOKENS.accent : emphasised(shown, row.tool) ? TOKENS.ink : TOKENS.muted;
      context.fillText(row.text, nameLeft, height / 2 + 0.5);
      if (row.badge) {
        const left = width - (widestBadgeAt.get(slot.x) ?? 0);
        context.strokeStyle = TOKENS.muted;
        context.lineWidth = 1;
        context.strokeRect(left + 0.5, 2.5, row.badgeWidth - 1, height - 5);
        context.font = badgeFont;
        context.fillStyle = TOKENS.muted;
        context.fillText(row.badge, left + 5, height / 2 + 0.5);
      }
      return {
        key: row.tool,
        texture: textureOf(canvas),
        width,
        height,
        anchor,
        dx: slot.x - list.width / 2,
        dy: constants.toolListGapPx + list.height - slot.y - constants.toolRowPx,
        press: () => goCluster(cluster, row.tool),
      };
    });
  }, [stage, cell, cluster, listRoom, mostRows, leastNamePx, columnGapPx, view.selected, view.only, view.lens, view.filters]);

  // The bracket: the cell's back edge, and a stem from its middle up to the list.
  const bracket = useMemo(() => {
    const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(12), 3));
    const lines = new LineSegments(geometry, new LineBasicMaterial({ color: TOKENS.muted, depthTest: false, transparent: true }));
    lines.renderOrder = OVER_THE_STACK;
    lines.frustumCulled = false;
    return lines;
  }, []);
  useEffect(() => () => (bracket.geometry.dispose(), bracket.material.dispose()), [bracket]);
  const up = useMemo(() => new Vector3(), []);
  const forward = useMemo(() => new Vector3(), []);
  const pixelsPerTan = pixelsPerTangent(frameAt(size).frame.height, constants.fieldOfViewDegrees);
  useFrame(() => {
    if (!cell) return;
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.getWorldDirection(forward);
    const back = cell.z - cell.depth / 2;
    const foot = new Vector3(cell.x, cell.y, back);
    const stem = ((constants.toolListGapPx - constants.toolRowPx / 4) * foot.clone().sub(camera.position).dot(forward)) / pixelsPerTan;
    const top = foot.clone().addScaledVector(up, stem);
    const corners = bracket.geometry.getAttribute('position');
    corners.setXYZ(0, cell.x - cell.width / 2, cell.y, back);
    corners.setXYZ(1, cell.x + cell.width / 2, cell.y, back);
    corners.setXYZ(2, foot.x, foot.y, foot.z);
    corners.setXYZ(3, top.x, top.y, top.z);
    corners.needsUpdate = true;
  });

  // The list is centred on its cell. Where that would take it out of its room, the whole list moves across to stay in view.
  const shift = (left: number, rightmost: number): number => {
    const least = room.left + constants.listEdgePx;
    const most = room.right - constants.listEdgePx;
    return left < least ? least - left : rightmost > most ? Math.max(most - rightmost, least - left) : 0;
  };
  if (plaques.length === 0) return null;
  return (
    <>
      <primitive object={bracket} />
      <Plaques plaques={plaques} size={size} shift={shift} />
    </>
  );
}

/** `card` says whether the picture keeps clear of a detail card or a hologram at its right. */
export function Names({ stage, size, card }: { stage: Stage; size: WindowSize; card: boolean }) {
  const view = useView();
  if (!namesShownAt(size, { distance: view.distance, tier: view.tier, cluster: view.cluster, card })) return null;
  if (view.distance === 'cluster' && view.cluster) return <ToolNames key={view.cluster} stage={stage} size={size} cluster={view.cluster} card={card} />;
  if (view.distance === 'tier' && view.tier) return <ClusterNames key={view.tier} stage={stage} size={size} tier={view.tier} />;
  return null;
}
