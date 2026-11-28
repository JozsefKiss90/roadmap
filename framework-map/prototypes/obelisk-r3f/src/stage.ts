/**
 * stage: the stack the prototype draws, and where its camera stands. Both come from the production
 * map: the layout the build runs, the fold between the stack's two forms, and the camera arithmetic
 * with the presets of the scene spec. The prototype adds no position of its own.
 */
import data from 'virtual:obelisk-data';
import { FLAT_CORNERS, pixelsPerTangent, placeToFit, placeToFitPoints, radians } from '../../../src/camera';
import type { CameraPlace, Frame, Region } from '../../../src/camera';
import { constants } from '../../../src/constants';
import { createFold, rowsInStack } from '../../../src/fold';
import { roman } from './roman';
import { listShape, standingStretch, staircaseHeight, tierLabelBlock, tierNamesFit } from '../../../src/label-layout';
import type { ListShape, TierLabelSizes } from '../../../src/label-layout';
import type { CellLayout, MarkLayout, PlateLayout, Point, StackLayout } from '../../../src/layout';
import {
  clusterNamesFitAt,
  hasBar,
  pageLayoutAt,
  pictureMarginsAt,
  pictureRoomAt,
  restAngleAt,
  restInsetsAt,
  stackWrapsAt,
  toolNamesFitAt,
} from '../../../src/page-layout';
import type { PageLayout, WindowSize } from '../../../src/page-layout';

/** One slab of stone: a plate, or a row of a wrapped plate, with the cells cut into it. */
export interface Slab {
  tier: string;
  rect: PlateLayout;
  cells: CellLayout[];
}

/** The stack in one of its forms: every row a plate of its own, or every tier on one plate. */
export interface Form {
  slabs: Slab[];
  cells: CellLayout[];
  marks: MarkLayout[];
}

export interface Stage {
  wrapped: boolean;
  layout: StackLayout;
  /** The stack as it stands at the stack distance, and with a tier open. They are one where the layout is not wrapped. */
  folded: Form;
  open: Form;
  restPlates: PlateLayout[];
  centre: Point;
}

/**
 * How the page stands round the picture. The page with the obelisk shows the selected tool in its
 * own bay, so no card takes room beside the picture; it has margins of its own at rest, and a bay
 * of its own width. `nameScales` are the sizes a tier's name is tried at, largest first, before the
 * names are left out: the stack page has the one size of the production map. `nameClearPx` is more
 * clear space asked between one label and the next than the production map asks. `bar` is for the
 * windows whose layout has the bar: the margins of the stack at rest there, and the clear space over
 * a focused tier or cluster. This page draws no cluster names over a tier there, and keeps no room
 * for any; the tools of a focused cluster are listed over its cell where `toolListAt` finds the room.
 */
export const page: { cardBeside: boolean; inset: { top: number; right: number; bottom: number } | null; bayPx: number | null; nameScales: number[]; nameClearPx: number; roman: boolean; bar: { inset: { top: number; right: number; bottom: number; left: number }; focusTopPx: number } | null } = {
  cardBeside: true,
  bar: null,
  roman: false,
  inset: null,
  bayPx: null,
  nameScales: [1],
  nameClearPx: 0,
};

/** A tier as the page writes it: "T7", or "VII" on a page that numbers its tiers in Roman numerals. */
export const tierMark = (tier: string): string => (page.roman ? roman(tier) : tier);

/** The sizes of a tier's label with its name at a share of its full size. The count keeps its size. */
export function labelSizesAt(scale: number): TierLabelSizes {
  if (scale === 1) return constants;
  return {
    ...constants,
    labelColumnPx: constants.labelColumnPx * scale,
    tierNamePx: constants.tierNamePx * scale,
    labelRisePx: constants.labelRisePx * scale,
    countGapPx: constants.countGapPx * scale,
  };
}

/** The margins the stack keeps at rest: the production map's, or the page's own beside the labels. */
function insetsAt(size: WindowSize): { top: number; right: number; bottom: number; left: number } {
  const inset = restInsetsAt(size, constants);
  if (hasBar(pageLayoutAt(size, constants))) return page.bar ? page.bar.inset : inset;
  return page.inset ? { ...inset, ...page.inset } : inset;
}

/**
 * The camera's angle at rest. Under the bar the production map fits it to the room under its bar.
 * A page with margins of its own there has more room, so it asks for a window that much taller.
 */
function restAngleOf(size: WindowSize, plates: readonly PlateLayout[]): { tiltDegrees: number; turnDegrees: number } {
  if (!page.bar || !hasBar(pageLayoutAt(size, constants))) return restAngleAt(size, constants, plates);
  const theirs = restInsetsAt(size, constants);
  const taller = { width: size.width, height: size.height + theirs.top + theirs.bottom - page.bar.inset.top - page.bar.inset.bottom };
  return restAngleAt(hasBar(pageLayoutAt(taller, constants)) ? taller : size, constants, plates);
}

const copy = <T extends object>(items: readonly T[]): T[] => items.map((item) => ({ ...item }));

export function makeStage(wrapped: boolean): Stage {
  const layout = wrapped ? data.wrapped : data.flat;
  const fold = createFold(layout);
  fold.set(1);
  const foldedCells = copy(fold.stack.cells);
  const foldedMarks = copy(fold.stack.marks);
  const restPlates = rowsInStack(layout);
  const folded: Form = {
    slabs: restPlates.map((rect, i) => ({
      tier: rect.tier,
      rect,
      cells: foldedCells.filter((cell) => layout.rows[i]!.clusters.includes(cell.cluster)),
    })),
    cells: foldedCells,
    marks: foldedMarks,
  };
  const open: Form = {
    slabs: layout.plates.map((rect) => ({ tier: rect.tier, rect, cells: layout.cells.filter((cell) => cell.tier === rect.tier) })),
    cells: layout.cells,
    marks: layout.marks,
  };
  const middleOf = (ends: number[]): number => (Math.min(...ends) + Math.max(...ends)) / 2;
  const centre = {
    x: middleOf(restPlates.flatMap((plate) => [plate.x - plate.width / 2, plate.x + plate.width / 2])),
    y: middleOf(restPlates.map((plate) => plate.y)),
    z: middleOf(restPlates.flatMap((plate) => [plate.z - plate.depth / 2, plate.z + plate.depth / 2])),
  };
  return { wrapped, layout, folded, open, restPlates, centre };
}

export const wrapsAt = (size: WindowSize): boolean => stackWrapsAt(size, constants);
export const pageLayoutOf = (size: WindowSize): PageLayout => pageLayoutAt(size, constants);
export const underBar = (size: WindowSize): boolean => hasBar(pageLayoutAt(size, constants));

/**
 * The picture the camera draws. It is larger than the window, so that the orbit axis stands at the
 * middle of the room inside the rest insets, as in the production map. `origin` is where the
 * picture's top left corner lies in the window.
 */
export function frameAt(size: WindowSize): { frame: Frame; origin: { x: number; y: number } } {
  const inset = insetsAt(size);
  const extraX = inset.left - inset.right;
  const extraY = inset.top - inset.bottom;
  const width = size.width + Math.abs(extraX);
  const height = size.height + Math.abs(extraY);
  const besideX = (width - (size.width - inset.left - inset.right)) / 2;
  const besideY = (height - (size.height - inset.top - inset.bottom)) / 2;
  return {
    frame: { width, height, inset: { top: besideY, right: besideX, bottom: besideY, left: besideX } },
    origin: { x: Math.min(0, extraX), y: Math.min(0, extraY) },
  };
}

export interface Placed {
  place: CameraPlace;
  /** Whether each tier's label has its name under its count, at rest. */
  names: boolean;
  /** The share of its full size a tier's name is drawn at. */
  nameScale: number;
  /** The camera's angle at rest in this window. */
  restAngle: { tiltDegrees: number; turnDegrees: number };
}

/** Where the camera stands for a place of the map in a window: `restFit` and `placeOf` of the production scene. */
export function placeAt(
  stage: Stage,
  size: WindowSize,
  at: { distance: 'stack' | 'tier' | 'cluster'; tier: string | null; cluster: string | null; card: boolean },
): Placed {
  const { layout, restPlates, centre } = stage;
  const { frame, origin } = frameAt(size);
  const field = constants.fieldOfViewDegrees;
  const open = { card: at.card, strip: false };
  const beside = pictureRoomAt(size, constants, open);
  // The page's own bay takes the card's place at the right.
  const room = at.card && page.bayPx !== null && beside.right < size.width ? { ...beside, right: size.width - page.bayPx } : beside;
  const inPicture = (left: number, top: number, right: number, bottom: number): Region => ({
    left: left - origin.x,
    top: top - origin.y,
    right: right - origin.x,
    bottom: bottom - origin.y,
  });
  const flat = (rectangle: PlateLayout | CellLayout) => ({
    min: { x: rectangle.x - rectangle.width / 2, y: rectangle.y, z: rectangle.z - rectangle.depth / 2 },
    max: { x: rectangle.x + rectangle.width / 2, y: rectangle.y, z: rectangle.z + rectangle.depth / 2 },
  });
  const restAngle = restAngleOf(size, restPlates);
  const margins = pictureMarginsAt(size, constants);
  // Under the bar this page sets a focused plate or cell close under it, with no room kept for names.
  const close = page.bar && underBar(size) ? page.bar.focusTopPx : null;

  const cell = at.distance === 'cluster' ? layout.cells.find((each) => each.cluster === at.cluster) : undefined;
  if (cell) {
    const list = toolListAt(size, at.card, cell.cluster);
    const listRoom = list ? list.shape.rows * constants.toolRowPx + constants.toolListGapPx : 0;
    const region = inPicture(room.left + margins.side, room.top + (close ?? margins.top) + listRoom, room.right - margins.side, room.bottom - margins.bottom);
    const place = placeToFit(flat(cell), frame, region, field, constants.clusterTiltDegrees, constants.clusterTurnDegrees, {
      mostPixelsPerUnit: constants.clusterMostPixelsPerUnit,
      align: 'top',
    });
    return { place, names: false, nameScale: 1, restAngle };
  }

  const plate = at.distance === 'stack' ? undefined : layout.plates.find((each) => each.tier === at.tier);
  if (plate) {
    const count = layout.cells.filter((each) => each.tier === plate.tier).length;
    const named = clusterNamesFitAt(size, constants, open, count);
    const region = inPicture(
      room.left + margins.side,
      room.top + (close ?? margins.top + (named ? staircaseHeight(count, constants.clusterRowPx, constants.clusterNameGapPx) : 0)),
      room.right - (named && close === null ? constants.tierInsetRightPx : margins.side),
      room.bottom - margins.bottom,
    );
    const place = placeToFit(flat(plate), frame, region, field, constants.tierTiltDegrees, constants.tierTurnDegrees, {
      mostPixelsPerUnit: constants.tierMostPixelsPerUnit,
      align: 'top',
    });
    return { place, names: false, nameScale: 1, restAngle };
  }

  // At rest: every corner of every plate inside the rest insets, with the tier labels in the left one.
  const inset = insetsAt(size);
  const pixelsPerTan = pixelsPerTangent(frame.height, field);
  const plateCorners: Point[] = restPlates.flatMap((each) =>
    [0, constants.plateThickness].flatMap((under) =>
      FLAT_CORNERS.map(([alongX, alongZ]) => ({ x: each.x + (alongX * each.width) / 2, y: each.y - under, z: each.z + (alongZ * each.depth) / 2 })),
    ),
  );
  const labelCorners = (unitsPerPixel: number, sizes: TierLabelSizes, names: boolean): Point[] => {
    const stretch = standingStretch(restAngle.tiltDegrees, restAngle.turnDegrees);
    const block = tierLabelBlock(sizes, names);
    return layout.plates.flatMap((each) =>
      [block.near, block.far].flatMap((along) =>
        [block.above, -block.below].map((over) => ({
          x: layout.bounds.min.x - along * stretch.along * unitsPerPixel,
          y: each.y + over * stretch.up * unitsPerPixel,
          z: each.z,
        })),
      ),
    );
  };
  const fit = (left: number, labels: { sizes: TierLabelSizes; names: boolean } | null): CameraPlace => {
    const region = inPicture(left, inset.top, room.right - inset.right, room.bottom - inset.bottom);
    const within = (corners: Point[]): CameraPlace =>
      placeToFitPoints(plateCorners, corners, centre, frame, region, field, restAngle.tiltDegrees, restAngle.turnDegrees);
    let place = within([]);
    if (labels === null) return place;
    for (let round = 0; round < 5; round += 1) place = within(labelCorners(place.range / pixelsPerTan, labels.sizes, labels.names));
    return place;
  };
  if (underBar(size)) return { place: fit(inset.left, null), names: false, nameScale: 1, restAngle };
  const plateSpacing = Math.min(
    Infinity,
    ...layout.plates.flatMap((each) => layout.plates.map((other) => Math.abs(each.y - other.y)).filter((apart) => apart > 0)),
  );
  for (const nameScale of page.nameScales) {
    const sizes = labelSizesAt(nameScale);
    // A smaller name needs a narrower column, and the stack takes the room it gives up.
    const withNames = fit(inset.left - (constants.labelColumnPx - sizes.labelColumnPx), { sizes, names: true });
    const apartPx = (plateSpacing * Math.sin(radians(restAngle.tiltDegrees)) * pixelsPerTan) / withNames.range;
    if (tierNamesFit(apartPx - page.nameClearPx, sizes)) return { place: withNames, names: true, nameScale, restAngle };
  }
  return { place: fit(inset.left - (constants.labelColumnPx - constants.labelCountPx), { sizes: constants, names: false }), names: false, nameScale: 1, restAngle };
}

/** The room of a window the picture is kept in: beside the rail, and clear of the detail card or the page's bay. */
export function roomAt(size: WindowSize, card: boolean): Region {
  const beside = pictureRoomAt(size, constants, { card, strip: false });
  return card && page.bayPx !== null && beside.right < size.width ? { ...beside, right: size.width - page.bayPx } : beside;
}

/** The list of a focused cluster's tools over its cell: its columns and rows, the most rows a column has, the least width a name is cut to, and the gap between two columns. */
export interface ToolList {
  shape: ListShape;
  mostRows: number;
  leastNamePx: number;
  columnGapPx: number;
}

/** Under the bar of a page with margins of its own there, a tool's name may be cut shorter than the production map cuts it, so that more columns fit. Its columns stand closer, which leaves the names more of the width. */
const UNDER_BAR_NAME_LEAST_PX = 48;
const UNDER_BAR_COLUMN_GAP_PX = 20;

/**
 * The list of a focused cluster's tools, or null where it has no room.
 *
 * Beside the rail, and under the production map's bar, it is the production map's list. Under the
 * bar of a page with margins of its own there, a window is too low for columns of twenty rows: the
 * list gets as many columns as the room's width holds, and its rows may take all the height but
 * the least a cell needs. Of the shapes that fit, the one is taken whose rows come nearest to half
 * of that height, so neither the names nor the cell are pressed small.
 */
export function toolListAt(size: WindowSize, card: boolean, cluster: string): ToolList | null {
  const count = data.clusters[cluster]!.tools;
  if (!page.bar || !underBar(size)) {
    const shape = listShape(count, constants.toolListMostRows);
    if (!toolNamesFitAt(size, constants, { card, strip: false }, shape)) return null;
    return { shape, mostRows: constants.toolListMostRows, leastNamePx: constants.toolNameLeastPx, columnGapPx: constants.toolColumnGapPx };
  }
  const room = roomAt(size, card);
  const margins = pictureMarginsAt(size, constants);
  const down = room.bottom - margins.bottom - (room.top + page.bar.focusTopPx) - constants.toolListGapPx - constants.leastCellHeightPx;
  const across = room.right - room.left - 2 * constants.listEdgePx;
  const leastRow = constants.toolIconPx + constants.toolPartGapPx + UNDER_BAR_NAME_LEAST_PX + constants.toolBadgeGapPx + constants.toolBadgeRoomPx;
  const most = Math.min(constants.toolListMostRows, Math.floor(down / constants.toolRowPx));
  for (let mostRows = Math.max(1, Math.ceil(most / 2)); mostRows <= most; mostRows += 1) {
    const shape = listShape(count, mostRows);
    if (shape.columns * leastRow + Math.max(0, shape.columns - 1) * UNDER_BAR_COLUMN_GAP_PX <= across) return { shape, mostRows, leastNamePx: UNDER_BAR_NAME_LEAST_PX, columnGapPx: UNDER_BAR_COLUMN_GAP_PX };
  }
  return null;
}

/**
 * Whether names stand over what is focused: the names of a focused tier's clusters, or of a focused
 * cluster's tools. `placeAt` keeps their room where this says so.
 */
export function namesShownAt(size: WindowSize, at: { distance: 'stack' | 'tier' | 'cluster'; tier: string | null; cluster: string | null; card: boolean }): boolean {
  if (at.distance === 'cluster' && at.cluster) return toolListAt(size, at.card, at.cluster) !== null;
  // Under the bar a page with margins of its own there sets a focused tier close under the bar, with no names.
  if (page.bar && underBar(size)) return false;
  const open = { card: at.card, strip: false };
  if (at.distance === 'tier' && at.tier) return clusterNamesFitAt(size, constants, open, Object.values(data.clusters).filter((cluster) => cluster.tier === at.tier).length);
  return false;
}

export interface Limits {
  minTilt: number;
  maxTilt: number;
  turn: number;
  minRange: number;
  maxRange: number;
}

/** How far the camera may be moved from a place, as the production scene limits it. */
export function limitsAt(distance: 'stack' | 'tier' | 'cluster', place: CameraPlace): Limits {
  if (distance === 'stack') {
    return {
      minTilt: constants.minTiltDegrees,
      maxTilt: constants.maxTiltDegrees,
      turn: Infinity,
      minRange: place.range * constants.nearestZoom,
      maxRange: place.range * constants.farthestZoom,
    };
  }
  return {
    minTilt: place.tiltDegrees - constants.focusTiltSlackDegrees,
    maxTilt: constants.focusMaxTiltDegrees,
    turn: constants.focusTurnDegrees,
    minRange: place.range * constants.focusNearestZoom,
    maxRange: place.range * constants.focusFarthestZoom,
  };
}

export { constants };
