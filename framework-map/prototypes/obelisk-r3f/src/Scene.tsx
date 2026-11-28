/**
 * Scene: the stack in React Three Fiber. Every plate, cell and cube is the obsidian asset of
 * src/asset (the black glass plate with its cells cut in, and one crystal cube for each tool), under
 * the asset's own light. The camera is the production map's: the same presets, the same fit, the
 * same limits. Nothing moves but the camera, and the frame loop runs on demand, so the picture is
 * still while the partner does nothing.
 */
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CanvasTexture, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, Vector2, Vector3 } from 'three';
import type { DirectionalLight, Material, ShaderMaterial } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import data from 'virtual:obelisk-data';
import { pixelsPerTangent, radians, towardCamera } from '../../../src/camera';
import type { CameraPlace } from '../../../src/camera';
import { tierCountText } from '../../../src/display';
import { standingStretch, tierLabelBlock } from '../../../src/label-layout';
import type { CellLayout, MarkLayout } from '../../../src/layout';
import type { WindowSize } from '../../../src/page-layout';
import { Cubes } from './asset/Cubes';
import type { CubeEvents, CubePlace } from './asset/Cubes';
import { floorMaterial, GLASS, PLATE, REST_VIEW, stoneMaterial, studio } from './asset/glass';
import { floorGeometry, plateGeometry } from './asset/Plate';
import { Names } from './Names';
import { outlineMaterial } from './outline';
import { TOKENS } from './spec';
import { ROMAN_FACE } from './roman';
import { constants, frameAt, labelSizesAt, limitsAt, page, placeAt, tierMark, underBar } from './stage';
import type { Form, Stage } from './stage';
import { emphasised, getHover, getView, goCluster, goTier, reducedMotion, setHover, useHover, useView } from './store';
import { tileCorner } from './tiles';

/** What is under way. The capture script waits for all of it to end. */
export const motion = { flying: false, fading: false, frames: 0, landings: 0 };

const FIELD = constants.fieldOfViewDegrees;

/** The tiers whose plates stand above the focused one: they fade, as in the production map. */
function fadedTiers(stage: Stage, tier: string | null): Set<string> {
  const focused = tier ? stage.layout.plates.find((plate) => plate.tier === tier) : undefined;
  if (!focused) return new Set();
  return new Set(stage.layout.plates.filter((plate) => plate.y > focused.y).map((plate) => plate.tier));
}

/** Where a point of the scene is drawn, in pixels of the window the page is laid out for. `canvas` is the real window, which shows the part of it at `tileCorner`. */
function toWindow(point: Vector3, camera: PerspectiveCamera, canvas: WindowSize): { x: number; y: number } {
  const drawn = point.clone().project(camera);
  return { x: tileCorner.x + ((drawn.x + 1) / 2) * canvas.width, y: tileCorner.y + ((1 - drawn.y) / 2) * canvas.height };
}

/** The camera: its lens, its place for the view, its flights and the limits on orbit and zoom. */
function Rig({ stage, size, roomAtRight }: { stage: Stage; size: WindowSize; roomAtRight: boolean }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  // The canvas is the real window. It is the window the page is laid out for, but for a capture in parts (see tiles.ts).
  const canvas = useThree((state) => state.size);
  const view = useView();
  const flight = useRef<{ from: Vector3; fromTarget: Vector3; to: Vector3; toTarget: Vector3; start: number; ms: number; land: () => void } | null>(null);
  const placed = useRef(false);

  const controls = useMemo(() => {
    const made = new OrbitControls(camera, gl.domElement);
    made.enablePan = false;
    made.enableDamping = false;
    made.rotateSpeed = 0.6;
    return made;
  }, [camera, gl]);
  useEffect(() => {
    const onChange = (): void => invalidate();
    const onStart = (): void => setHover(null);
    controls.addEventListener('change', onChange);
    controls.addEventListener('start', onStart);
    return () => {
      controls.removeEventListener('change', onChange);
      controls.removeEventListener('start', onStart);
      controls.dispose();
    };
  }, [controls, invalidate]);

  // The lens. The picture is larger than the window (see frameAt); the canvas shows the window's part of it.
  useLayoutEffect(() => {
    const { frame, origin } = frameAt(size);
    camera.fov = FIELD;
    camera.aspect = frame.width / frame.height;
    camera.setViewOffset(frame.width, frame.height, tileCorner.x - origin.x, tileCorner.y - origin.y, canvas.width, canvas.height);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, canvas.width, canvas.height, invalidate]);

  const card = roomAtRight || (page.cardBeside && view.selected !== null);
  useLayoutEffect(() => {
    const { place } = placeAt(stage, size, { distance: view.distance, tier: view.tier, cluster: view.cluster, card });
    const limits = limitsAt(view.distance, place);
    const range = Math.min(limits.maxRange, Math.max(limits.minRange, place.range * view.zoom));
    const stands: CameraPlace = { ...place, range };
    const out = towardCamera(stands.tiltDegrees, stands.turnDegrees);
    const toTarget = new Vector3(stands.target.x, stands.target.y, stands.target.z);
    const to = toTarget.clone().add(new Vector3(out.x, out.y, out.z).multiplyScalar(stands.range));
    const land = (): void => {
      camera.position.copy(to);
      controls.target.copy(toTarget);
      camera.lookAt(toTarget);
      controls.minPolarAngle = radians(limits.minTilt);
      controls.maxPolarAngle = radians(limits.maxTilt);
      controls.minAzimuthAngle = Number.isFinite(limits.turn) ? -radians(limits.turn) : -Infinity;
      controls.maxAzimuthAngle = Number.isFinite(limits.turn) ? radians(limits.turn) : Infinity;
      controls.minDistance = limits.minRange;
      controls.maxDistance = limits.maxRange;
      controls.enabled = true;
      controls.update();
      flight.current = null;
      motion.flying = false;
      motion.landings += 1;
    };
    const ms = placed.current && !reducedMotion() ? constants.flightMs : 0;
    placed.current = true;
    setHover(null);
    if (ms === 0) {
      land();
    } else {
      controls.enabled = false;
      motion.flying = true;
      flight.current = { from: camera.position.clone(), fromTarget: controls.target.clone(), to, toTarget, start: performance.now(), ms, land };
    }
    invalidate();
  }, [stage, size, view.distance, view.tier, view.cluster, view.zoom, card, camera, controls, invalidate]);

  const target = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const flying = flight.current;
    if (flying) {
      const elapsed = (performance.now() - flying.start) / flying.ms;
      if (elapsed >= 1) {
        flying.land();
      } else {
        const eased = 1 - (1 - elapsed) ** 3;
        camera.position.lerpVectors(flying.from, flying.to, eased);
        target.lerpVectors(flying.fromTarget, flying.toTarget, eased);
        camera.lookAt(target);
        controls.target.copy(target);
      }
      invalidate();
    }

    // The planes that bound what is drawn keep close round the stack: the camera stands far off behind a narrow lens.
    const reach = Math.hypot(stage.layout.bounds.max.x - stage.layout.bounds.min.x, stage.layout.bounds.max.y - stage.layout.bounds.min.y) + 40;
    const away = camera.position.distanceTo(new Vector3(stage.centre.x, stage.centre.y, stage.centre.z));
    camera.near = Math.max(1, away - reach);
    camera.far = away + reach;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    scale.pixelsPerUnit = pixelsPerTangent(frameAt(size).frame.height, FIELD) / camera.position.distanceTo(controls.target);
    motion.frames += 1;
  }, -1);

  return null;
}

/** The scale the camera sees the stack at, as the rig last set it: CSS pixels for one layout unit at the orbit target. */
export const scale = { pixelsPerUnit: 0 };

const UP = new Vector3(0, 1, 0);
const ORIGIN = new Vector3();

/**
 * How the studio stands before a camera that looks along `sight`: the turn of a frame that looks
 * where a top face sends that line of sight. Two cameras with the same such frame see the same part
 * of the studio in the top faces at the middle of their pictures.
 */
function mirrored(sight: Vector3, into: Quaternion): Quaternion {
  return into.setFromRotationMatrix(new Matrix4().lookAt(ORIGIN, new Vector3(sight.x, -sight.y, sight.z), UP));
}

/** The studio is placed for the asset's camera at rest; this undoes that camera's frame. */
const fromAssetRest = mirrored(new Vector3(...REST_VIEW.target).sub(new Vector3(...REST_VIEW.position)).normalize(), new Quaternion()).invert();

/**
 * The asset's light: the studio the glass reflects, and the two lights of the specimen. The studio
 * is placed for the asset's camera, so it is turned to stand the same way before the camera of each
 * place of the map: the top faces of the stack, a tier and a cluster reflect what the asset's top
 * face reflects. It turns with a flight and is fixed in the scene between flights, so the
 * reflections slide over the glass when the partner orbits, as on the asset page.
 */
function Studio() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const room = studio(gl);
    scene.environment = room;
    invalidate();
    return () => {
      scene.environment = null;
      room.dispose();
    };
  }, [gl, scene, invalidate]);
  const light = useRef<DirectionalLight>(null);
  const placedFor = useRef(-1);
  const turn = useMemo(() => new Quaternion(), []);
  const sight = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    if (!motion.flying && placedFor.current === motion.landings) return;
    placedFor.current = motion.landings;
    mirrored(camera.getWorldDirection(sight), turn).multiply(fromAssetRest);
    scene.environmentRotation.setFromQuaternion(turn);
    light.current?.position.set(...GLASS.direct.position).applyQuaternion(turn);
  });
  return (
    <>
      <ambientLight color={GLASS.ambient.colour} intensity={GLASS.ambient.strength} />
      <directionalLight ref={light} color={GLASS.direct.colour} intensity={GLASS.direct.strength} position={[...GLASS.direct.position]} />
    </>
  );
}

/** The plates of black glass. A click on one goes to its tier, or to the cell under the pointer on the focused plate. */
function Plates({ stage, form, quietly }: { stage: Stage; form: Form; quietly: boolean }) {
  const view = useView();
  const invalidate = useThree((state) => state.invalidate);
  const slabs = useMemo(
    () =>
      form.slabs.map((slab) => {
        // The asset's plate is centred on its own origin with its top face at 0; it is set down where the layout has the plate.
        const cells = slab.cells.map((cell) => ({ id: cell.cluster, x: cell.x - slab.rect.x, z: cell.z - slab.rect.z, width: cell.width, depth: cell.depth }));
        return { slab, stone: plateGeometry(slab.rect.width, slab.rect.depth, cells), floors: floorGeometry(cells), glass: stoneMaterial(), floor: floorMaterial() };
      }),
    [form],
  );
  useEffect(() => () => slabs.forEach((each) => (each.stone.dispose(), each.floors.dispose(), each.glass.dispose(), each.floor.dispose())), [slabs]);

  const faded = useMemo(() => fadedTiers(stage, view.tier), [stage, view.tier]);
  const fade = useRef<{ start: number } | null>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current || reducedMotion()) {
      for (const { slab, glass, floor } of slabs) setOpacity([glass, floor], faded.has(slab.tier) ? constants.fadedPlateOpacity : 1);
      first.current = false;
    } else {
      fade.current = { start: performance.now() };
      motion.fading = true;
    }
    invalidate();
  }, [slabs, faded, invalidate]);
  useFrame(() => {
    if (!fade.current) return;
    const share = Math.min(1, (performance.now() - fade.current.start) / constants.fadeMs);
    for (const { slab, glass, floor } of slabs) {
      const to = faded.has(slab.tier) ? constants.fadedPlateOpacity : 1;
      setOpacity([glass, floor], share >= 1 ? to : glass.opacity + (to - glass.opacity) * share);
    }
    if (share >= 1) {
      fade.current = null;
      motion.fading = false;
    }
    invalidate();
  });

  const onClick = (event: ThreeEvent<MouseEvent>, tier: string, cells: CellLayout[]): void => {
    // A drag that ends on a plate is not a click, and a faded plate lets the click through to the plate under it.
    if (event.delta > constants.clickSlopPx || faded.has(tier)) return;
    event.stopPropagation();
    const now = getView();
    if (now.distance === 'stack' || now.tier !== tier) return goTier(tier);
    const cell = cells.find(
      (each) => Math.abs(event.point.x - each.x) <= each.width / 2 && Math.abs(event.point.z - each.z) <= each.depth / 2,
    );
    if (cell) goCluster(cell.cluster, null, quietly);
    else if (now.distance === 'cluster') goTier(tier);
  };

  return (
    <>
      {slabs.map(({ slab, stone, floors, glass, floor }, i) => (
        <group key={i} position={[slab.rect.x, slab.rect.y, slab.rect.z]} onClick={(event) => onClick(event, slab.tier, slab.cells)}>
          <mesh geometry={stone} material={glass} />
          <mesh geometry={floors} material={floor} />
        </group>
      ))}
    </>
  );
}

function setOpacity(materials: Material[], opacity: number): void {
  const transparent = opacity < 1;
  for (const material of materials) {
    material.opacity = opacity;
    if (material.transparent === transparent) continue;
    material.transparent = transparent;
    material.depthWrite = !transparent;
    material.needsUpdate = true;
  }
}

/** The tools: the asset's crystal cubes. Hover and a click on one are told to the store. */
function Marks({ stage, form }: { stage: Stage; form: Form }) {
  const view = useView();
  const hover = useHover();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const canvas = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const faded = useMemo(() => fadedTiers(stage, view.tier), [stage, view.tier]);
  // The cubes on a faded plate are not drawn.
  const byTool = useMemo(() => new Map(form.marks.filter((mark) => !faded.has(mark.tier)).map((mark) => [mark.tool, mark])), [form, faded]);
  const places = useMemo<CubePlace[]>(() => [...byTool.values()].map((mark) => ({ id: mark.tool, x: mark.x, y: mark.y, z: mark.z, step: data.tools[mark.tool]!.step })), [byTool]);
  const dimmed = useMemo(
    () => new Set(places.filter((place) => !emphasised({ only: view.only, lens: view.lens, filters: view.filters }, place.id)).map((place) => place.id)),
    [places, view.only, view.lens, view.filters],
  );
  const accent = [view.selected, hover?.tool].filter((tool) => typeof tool === 'string');
  useLayoutEffect(() => invalidate(), [places, dimmed, view.selected, hover?.tool, invalidate]);

  const showHover = (mark: MarkLayout, held: boolean): void => {
    const at = toWindow(new Vector3(mark.x, mark.y, mark.z), camera, canvas);
    setHover({ tool: mark.tool, x: Math.round(at.x), y: Math.round(at.y), held });
  };
  // A finger held in place for half a second shows what a pointer's hover shows.
  const hold = useRef(0);
  const endHold = (): void => window.clearTimeout(hold.current);
  useEffect(() => endHold, []);

  const events: CubeEvents = {
    onPointerMove: (event, place) => {
      const mark = byTool.get(place.id);
      if (!mark || event.pointerType === 'touch' || motion.flying) return;
      event.stopPropagation();
      showHover(mark, false);
    },
    onPointerOut: () => {
      if (!getHover()?.held) setHover(null);
    },
    onPointerDown: (event, place) => {
      const mark = byTool.get(place.id);
      if (!mark || event.pointerType !== 'touch') return;
      setHover(null);
      endHold();
      const from = { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY };
      const moved = (now: PointerEvent): void => {
        if (Math.hypot(now.clientX - from.x, now.clientY - from.y) > constants.touchSlopPx) stop();
      };
      const stop = (): void => {
        endHold();
        window.removeEventListener('pointermove', moved);
        window.removeEventListener('pointerup', stop);
        window.removeEventListener('pointercancel', stop);
      };
      window.addEventListener('pointermove', moved);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      hold.current = window.setTimeout(() => showHover(mark, true), constants.holdMs);
    },
    onClick: (event, place) => {
      const mark = byTool.get(place.id);
      const slop = event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType === 'touch' ? constants.touchSlopPx : constants.clickSlopPx;
      if (!mark || event.delta > slop) return;
      // A hold that showed the label selects nothing when the finger lifts.
      if (getHover()?.held) return event.stopPropagation();
      const now = getView();
      // From the stack a click anywhere on a plate goes to its tier; closer in, a cube selects its tool.
      if (now.distance === 'stack') return;
      event.stopPropagation();
      goCluster(mark.cluster, mark.tool);
    },
  };

  return <Cubes places={places} side={data.metrics.markSize} dimmed={dimmed} accent={accent} events={events} />;
}

/** The ring round the hovered mark, and the outlines of its cell and of the focused cluster's cell. */
function Outlines({ form }: { form: Form }) {
  const view = useView();
  const hover = useHover();
  const plane = useMemo(() => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  const ring = useMemo(() => outlineMaterial(1, 2), []);
  const hoverCell = useMemo(() => outlineMaterial(1, 0), []);
  const selectedCell = useMemo(() => outlineMaterial(2, 0), []);
  useFrame(({ gl }) => {
    for (const material of [ring, hoverCell, selectedCell]) material.uniforms.uPixelRatio!.value = gl.getPixelRatio();
  });
  const hovered = hover ? form.marks.find((mark) => mark.tool === hover.tool) : undefined;
  const cellOf = (cluster: string | null | undefined): CellLayout | undefined => form.cells.find((cell) => cell.cluster === cluster);
  const flat = (key: string, material: ShaderMaterial, x: number, y: number, z: number, width: number, depth: number, room: number) => {
    (material.uniforms.uShare!.value as Vector2).set(width / (width + room), depth / (depth + room));
    return <mesh key={key} geometry={plane} material={material} position={[x, y, z]} scale={[width + room, 1, depth + room]} renderOrder={10} />;
  };
  const underHover = view.distance === 'stack' || cellOf(hovered?.cluster)?.cluster !== view.cluster ? cellOf(hovered?.cluster) : undefined;
  const focused = cellOf(view.cluster);
  // The ring stands at the top face of the cube.
  const top = hovered ? hovered.y - PLATE.recess + hovered.size : 0;
  return (
    <>
      {hovered && flat('ring', ring, hovered.x, top, hovered.z, hovered.size, hovered.size, 1.2)}
      {underHover && flat('hover-cell', hoverCell, underHover.x, underHover.y, underHover.z, underHover.width, underHover.depth, 0.6)}
      {focused && flat('selected-cell', selectedCell, focused.x, focused.y, focused.z, focused.width, focused.depth, 0.6)}
    </>
  );
}

interface Title {
  texture: CanvasTexture;
  widthPx: number;
  heightPx: number;
  /** How far the label's foot stands under the plate's top face, in pixels of the label. */
  belowPx: number;
}

/** A label drawn on a canvas at three times its size, so it stays sharp at two device pixels to one. */
function drawTitle(lines: { text: string; font: string; colour: string; top: number; height: number; spacing?: string }[], heightPx: number, align: 'left' | 'right'): Title {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const measured = lines.map((line) => {
    context.font = line.font;
    context.letterSpacing = line.spacing ?? '0px';
    return context.measureText(line.text).width;
  });
  const widthPx = Math.ceil(Math.max(...measured)) + 2;
  const density = 3;
  canvas.width = widthPx * density;
  canvas.height = Math.ceil(heightPx * density);
  context.scale(density, density);
  context.textBaseline = 'middle';
  context.textAlign = align;
  for (const line of lines) {
    context.font = line.font;
    context.letterSpacing = line.spacing ?? '0px';
    context.fillStyle = line.colour;
    context.fillText(line.text, align === 'right' ? widthPx - 1 : 1, line.top + line.height / 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return { texture, widthPx, heightPx: canvas.height / density, belowPx: 0 };
}

/**
 * The tier titles, standing in the scene as the production map stands them: upright at the left end
 * of each plate and running along it, a count over a name. Under the bar each is one tag on the far
 * edge of its plate. They keep their size on screen, and they are drawn at the stack distance.
 */
function TierTitles({ stage, size, roomAtRight }: { stage: Stage; size: WindowSize; roomAtRight: boolean }) {
  const view = useView();
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const bar = underBar(size);
  // The labels are the ones the camera's place was fitted round: with room kept at the right, the names may be smaller.
  const rest = useMemo(() => placeAt(stage, size, { distance: 'stack', tier: null, cluster: null, card: roomAtRight }), [stage, size, roomAtRight]);
  const stretch = standingStretch(rest.restAngle.tiltDegrees, rest.restAngle.turnDegrees);
  const pixelsPerTan = pixelsPerTangent(frameAt(size).frame.height, FIELD);

  const titles = useMemo(() => {
    const sizes = labelSizesAt(rest.nameScale);
    const block = tierLabelBlock(sizes, rest.names);
    const probe = document.createElement('canvas').getContext('2d')!;
    // The counts keep the map's mono face: in the Roman face a figure 1 cannot be told from a numeral I.
    const tagFace = '"Geist Mono", ui-monospace, monospace';
    const tagPx = constants.tagPx;
    // The Roman face is wider than the map's serif, so its names are set as large as the widest of them leaves room for.
    let namePx = sizes.tierNamePx;
    if (page.roman) {
      probe.font = `400 ${namePx}px ${ROMAN_FACE}`;
      const widest = Math.max(...data.tiers.map((tier) => probe.measureText(tier.label).width));
      namePx *= Math.min(0.92, (sizes.labelColumnPx - 4) / widest);
    }
    const nameFace = page.roman ? ROMAN_FACE : '"Instrument Serif", serif';
    return data.tiers.map((tier) => {
      // A wrapped tier's title stands on its first row, which is the top one in the stack.
      const plate = stage.restPlates.find((each) => each.tier === tier.id)!;
      if (bar) {
        const roomPx = plate.width / stretch.along / (rest.place.range / pixelsPerTan);
        const font = `400 ${constants.tierTitlePx}px ${tagFace}`;
        probe.font = font;
        probe.letterSpacing = '0.1em';
        const mark = tierMark(tier.id);
        let text = `${mark} ${tier.label}`.toUpperCase();
        while (!page.bar && text.length > mark.length && probe.measureText(text).width > roomPx) text = `${text.slice(0, -2).trimEnd()}…`;
        const title = drawTitle([{ text, font, colour: TOKENS.ink, top: 0, height: constants.tierTitlePx + 2, spacing: '0.1em' }], constants.tierTitlePx + 2, 'left');
        return { tier: tier.id, plate, title: { ...title, belowPx: -constants.countOverPlatePx } };
      }
      const count = { text: tierCountText(tierMark(tier.id), tier.tools), font: `400 ${tagPx}px ${tagFace}`, colour: TOKENS.count, top: 0, height: constants.tagPx, spacing: '0.1em' };
      if (!rest.names) return { tier: tier.id, plate, title: { ...drawTitle([count], constants.tagPx, 'right'), belowPx: block.below } };
      const nameTop = block.above - sizes.labelRisePx;
      const name = { text: tier.label, font: `400 ${namePx}px ${nameFace}`, colour: TOKENS.ink, top: nameTop, height: block.above + block.below - nameTop };
      return { tier: tier.id, plate, title: { ...drawTitle([count, name], block.above + block.below, 'right'), belowPx: block.below } };
    });
  }, [stage, bar, rest, stretch.along, pixelsPerTan]);
  useEffect(() => () => titles.forEach(({ title }) => title.texture.dispose()), [titles]);

  const parts = useMemo(
    () =>
      titles.map(({ title }) => ({
        // The label's quad hangs from its right foot beside the plate, or from its left foot under the bar.
        geometry: new PlaneGeometry(1, 1).translate(bar ? 0.5 : -0.5, 0.5, 0),
        material: new MeshBasicMaterial({ map: title.texture, transparent: true, depthWrite: false, toneMapped: false }),
      })),
    [titles, bar],
  );
  useEffect(() => () => parts.forEach(({ geometry, material }) => (geometry.dispose(), material.dispose())), [parts]);

  const meshes = useRef<(Mesh | null)[]>([]);
  const forward = useMemo(() => new Vector3(), []);
  const anchor = useMemo(() => new Vector3(), []);
  useFrame(() => {
    camera.getWorldDirection(forward);
    titles.forEach(({ plate, title }, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      const edge = bar ? plate.z - plate.depth / 2 : plate.z;
      anchor.set(bar ? plate.x - plate.width / 2 : stage.layout.bounds.min.x, plate.y, edge);
      // How many layout units one pixel is, at the label.
      const unitsPerPixel = anchor.clone().sub(camera.position).dot(forward) / pixelsPerTan;
      const along = stretch.along * unitsPerPixel;
      const up = stretch.up * unitsPerPixel;
      mesh.position.set(anchor.x - (bar ? 0 : constants.labelGapPx * along), plate.y - title.belowPx * up, edge);
      mesh.scale.set(title.widthPx * along, title.heightPx * up, 1);
    });
  });

  if (view.distance !== 'stack') return null;
  return (
    <>
      {parts.map(({ geometry, material }, i) => (
        <mesh key={titles[i]!.tier} ref={(mesh) => void (meshes.current[i] = mesh)} geometry={geometry} material={material} renderOrder={5} />
      ))}
    </>
  );
}

/** What the capture and verification scripts read: the same record the baseline holds, measured from this renderer. */
function Probe({ stage, form }: { stage: Stage; form: Form }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const canvas = useThree((state) => state.size);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const round = (value: number): number => Math.round(value * 10) / 10;
    const at = (x: number, y: number, z: number): [number, number] => {
      const drawn = toWindow(new Vector3(x, y, z), camera, canvas);
      return [round(drawn.x), round(drawn.y)];
    };
    const face = (flat: { x: number; y: number; z: number; width: number; depth: number }) => {
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([alongX, alongZ]) =>
        at(flat.x + (alongX! * flat.width) / 2, flat.y, flat.z + (alongZ! * flat.depth) / 2),
      );
      const xs = corners.map((corner) => corner[0]);
      const ys = corners.map((corner) => corner[1]);
      return { corners, box: { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) } };
    };
    // The baseline measures the stack as the fold stands, with a tier's plate its first row while the stack is folded.
    const firstSlab = (tier: string) => form.slabs.find((slab) => slab.tier === tier)!.rect;
    const api = {
      isMoving: (): boolean => motion.flying || motion.fading,
      counts: { tools: form.marks.length, clusters: form.cells.length, tiers: stage.layout.plates.length },
      scale: () => ({ ...scale }),
      info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length ?? 0 }),
      measure: (cluster: string | null) => ({
        camera: {
          position: camera.position.toArray().map(round),
          quaternion: camera.quaternion.toArray().map((value) => Math.round(value * 1e5) / 1e5),
          fov: camera.fov,
        },
        plates: stage.layout.plates.map((plate) => ({ tier: plate.tier, ...face(firstSlab(plate.tier)) })),
        cells: form.cells.map((cell) => ({ cluster: cell.cluster, tier: cell.tier, ...face(cell) })),
        marks: form.marks.filter((mark) => mark.cluster === cluster).map((mark) => ({ tool: mark.tool, step: data.tools[mark.tool]!.step, centre: at(mark.x, mark.y, mark.z) })),
        // Every cube's top face, for the checks on the glyphs.
        tops: form.marks.map((mark) => ({
          tool: mark.tool,
          cluster: mark.cluster,
          tier: mark.tier,
          step: data.tools[mark.tool]!.step,
          ...face({ x: mark.x, y: mark.y - PLATE.recess + mark.size, z: mark.z, width: mark.size, depth: mark.size }),
        })),
      }),
      render: (): void => invalidate(),
    };
    (window as unknown as { obelisk: typeof api }).obelisk = api;
  }, [camera, gl, stage, form, canvas, invalidate]);

  // The page is ready once the scene has been drawn where it belongs.
  useFrame(() => {
    if (motion.frames >= 2 && document.documentElement.dataset.ready !== 'true') document.documentElement.dataset.ready = 'true';
    else if (motion.frames < 2) invalidate();
  });
  return null;
}

/** `roomAtRight` keeps the picture clear of the detail card's room at the right, whether or not a tool is selected. */
export function Scene({ stage, size, roomAtRight = false }: { stage: Stage; size: WindowSize; roomAtRight?: boolean }) {
  const view = useView();
  // At the stack distance every row of a wrapped tier is a plate of its own; closer in, a tier lies on one plate.
  const form = view.distance === 'stack' ? stage.folded : stage.open;
  const card = roomAtRight || (page.cardBeside && view.selected !== null);
  // Under the bar a click on a cell goes to the cluster and opens nothing over the stack.
  const quietly = page.bar !== null && underBar(size);
  return (
    <>
      <color attach="background" args={[TOKENS.stage]} />
      <Studio />
      <Rig stage={stage} size={size} roomAtRight={roomAtRight} />
      <Plates stage={stage} form={form} quietly={quietly} />
      <Marks stage={stage} form={form} />
      <Outlines form={form} />
      <TierTitles stage={stage} size={size} roomAtRight={roomAtRight} />
      <Names stage={stage} size={size} card={card} />
      <Probe stage={stage} form={form} />
    </>
  );
}
