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
import { listShape, standingStretch, staircaseHeight, tierLabelBlock, tierNamesFit } from '../../../src/label-layout';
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

/** How the page stands round the picture. The page with the obelisk shows the selected tool in its own bay, so no card takes room beside the picture. */
export const page = { cardBeside: true };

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
  const inset = restInsetsAt(size, constants);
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
  const room = pictureRoomAt(size, constants, open);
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
  const restAngle = restAngleAt(size, constants, restPlates);
  const margins = pictureMarginsAt(size, constants);

  const cell = at.distance === 'cluster' ? layout.cells.find((each) => each.cluster === at.cluster) : undefined;
  if (cell) {
    const shape = listShape(data.clusters[cell.cluster]!.tools, constants.toolListMostRows);
    const named = toolNamesFitAt(size, constants, open, shape);
    const listRoom = named ? shape.rows * constants.toolRowPx + constants.toolListGapPx : 0;
    const region = inPicture(room.left + margins.side, room.top + margins.top + listRoom, room.right - margins.side, room.bottom - margins.bottom);
    const place = placeToFit(flat(cell), frame, region, field, constants.clusterTiltDegrees, constants.clusterTurnDegrees, {
      mostPixelsPerUnit: constants.clusterMostPixelsPerUnit,
      align: 'top',
    });
    return { place, names: false, restAngle };
  }

  const plate = at.distance === 'stack' ? undefined : layout.plates.find((each) => each.tier === at.tier);
  if (plate) {
    const count = layout.cells.filter((each) => each.tier === plate.tier).length;
    const named = clusterNamesFitAt(size, constants, open, count);
    const region = inPicture(
      room.left + margins.side,
      room.top + margins.top + (named ? staircaseHeight(count, constants.clusterRowPx, constants.clusterNameGapPx) : 0),
      room.right - (named ? constants.tierInsetRightPx : margins.side),
      room.bottom - margins.bottom,
    );
    const place = placeToFit(flat(plate), frame, region, field, constants.tierTiltDegrees, constants.tierTurnDegrees, {
      mostPixelsPerUnit: constants.tierMostPixelsPerUnit,
      align: 'top',
    });
    return { place, names: false, restAngle };
  }

  // At rest: every corner of every plate inside the rest insets, with the tier labels in the left one.
  const inset = restInsetsAt(size, constants);
  const pixelsPerTan = pixelsPerTangent(frame.height, field);
  const plateCorners: Point[] = restPlates.flatMap((each) =>
    [0, constants.plateThickness].flatMap((under) =>
      FLAT_CORNERS.map(([alongX, alongZ]) => ({ x: each.x + (alongX * each.width) / 2, y: each.y - under, z: each.z + (alongZ * each.depth) / 2 })),
    ),
  );
  const labelCorners = (unitsPerPixel: number, names: boolean): Point[] => {
    const stretch = standingStretch(restAngle.tiltDegrees, restAngle.turnDegrees);
    const block = tierLabelBlock(constants, names);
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
  const fit = (left: number, names: boolean | null): CameraPlace => {
    const region = inPicture(left, inset.top, room.right - inset.right, room.bottom - inset.bottom);
    const within = (labels: Point[]): CameraPlace =>
      placeToFitPoints(plateCorners, labels, centre, frame, region, field, restAngle.tiltDegrees, restAngle.turnDegrees);
    let place = within([]);
    if (names === null) return place;
    for (let round = 0; round < 5; round += 1) place = within(labelCorners(place.range / pixelsPerTan, names));
    return place;
  };
  if (underBar(size)) return { place: fit(inset.left, null), names: false, restAngle };
  const withNames = fit(inset.left, true);
  const plateSpacing = Math.min(
    Infinity,
    ...layout.plates.flatMap((each) => layout.plates.map((other) => Math.abs(each.y - other.y)).filter((apart) => apart > 0)),
  );
  const apartPx = (plateSpacing * Math.sin(radians(restAngle.tiltDegrees)) * pixelsPerTan) / withNames.range;
  if (tierNamesFit(apartPx, constants)) return { place: withNames, names: true, restAngle };
  return { place: fit(inset.left - (constants.labelColumnPx - constants.labelCountPx), false), names: false, restAngle };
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
