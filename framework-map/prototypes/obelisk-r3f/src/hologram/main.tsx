/**
 * The stack with the obelisk in the rail's place. The obelisk is no part of the tier plates: it
 * stands in a column of its own at the right of the page, under the title, and projects what the
 * rail held (search, lens, filters, outline) and the selected tool as flat holograms into the bay
 * beside it. The stack is the same scene as on the stack page, drawn in the room that is left.
 *
 * The scene lays its picture out for a window with a rail at its left. Here that window is the room
 * left of the bay with the rail's width added, and it is hung so the rail's part of it lies off the
 * page: the camera arithmetic is the production map's, untouched.
 */
import { Canvas } from '@react-three/fiber';
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NeutralToneMapping } from 'three';
import data from 'virtual:obelisk-data';
import { railPxAt } from '../../../../src/page-layout';
import type { WindowSize } from '../../../../src/page-layout';
import '../../../../src/fonts.css';
import { Hud } from '../Hud';
import type { Emitter } from '../obelisk/Obelisk';
import { Scene } from '../Scene';
import { TOKENS } from '../spec';
import { constants, makeStage, page, pageLayoutOf, wrapsAt } from '../stage';
import { stepOut, useView } from '../store';
import '../styles.css';
import { Bay } from './Bay';
import type { PanelBox } from './Bay';
import { Column } from './Column';
import type { Spots } from './Column';
import './hologram.css';

page.cardBeside = false;

/** The column the obelisk stands in, the bay it projects into, and where the stone's canvas begins and ends in the column. */
const ZONE = { column: 240, bay: 360, stoneTop: 132, stoneBottom: 64, panelInset: 16, panelGap: 28 };
/** Under this width the bay lies over the stack and takes no room from it. */
const BAY_BESIDE_FROM = 1280;

const windowNow = (): WindowSize => ({ width: window.innerWidth, height: window.innerHeight });

/** The window the scene is laid out for, and how much of its left lies off the page. */
function mapWindow(size: WindowSize, zone: number): { size: WindowSize; rail: number } {
  for (const rail of [constants.railPx, constants.railIconsPx, 0]) {
    const asked = { width: Math.max(320, size.width - zone + rail), height: size.height };
    if (railPxAt(asked, constants) === rail) return { size: asked, rail };
  }
  return { size: { width: Math.max(320, size.width - zone), height: size.height }, rail: 0 };
}

/** The light from an emitter to the edge of the hologram, drawn on the page. */
function Light({ spot, panel, height }: { spot: Spots[Emitter]; panel: PanelBox; height: number }) {
  const edge = ZONE.bay - ZONE.panelGap;
  const from = { x: ZONE.bay + spot.x, top: ZONE.stoneTop + spot.top, bottom: ZONE.stoneTop + spot.bottom };
  return (
    <svg className="light" width={ZONE.bay + ZONE.column} height={height} aria-hidden="true">
      <defs>
        <linearGradient id="light-fade" gradientUnits="userSpaceOnUse" x1={from.x} y1="0" x2={edge} y2="0">
          <stop offset="0" stopColor="#4df0b4" stopOpacity="0.34" />
          <stop offset="1" stopColor="#4df0b4" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <polygon points={`${from.x},${from.top} ${edge},${panel.top} ${edge},${panel.bottom} ${from.x},${from.bottom}`} fill="url(#light-fade)" />
      <line x1={from.x} y1={from.top} x2={edge} y2={panel.top} />
      <line x1={from.x} y1={from.bottom} x2={edge} y2={panel.bottom} />
    </svg>
  );
}

function App() {
  const [size, setSize] = useState(windowNow);
  const [spots, setSpots] = useState<Spots | null>(null);
  const view = useView();
  useEffect(() => {
    const onResize = (): void => setSize(windowNow());
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') stepOut();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  const floating = size.width < BAY_BESIDE_FROM;
  const map = useMemo(() => mapWindow(size, ZONE.column + (floating ? 0 : ZONE.bay)), [size, floating]);
  const wrapped = wrapsAt(map.size);
  const stage = useMemo(() => makeStage(wrapped), [wrapped]);
  const tools = Object.keys(data.tools).length;
  // The cap projects the selected tool; otherwise the slot that is on projects its own.
  const emitter: Emitter | null = view.selected ? 'tool' : view.holo;
  const onSpots = useCallback((next: Spots) => setSpots(next), []);
  const [panel, setPanel] = useState<PanelBox | null>(null);
  const onPanel = useCallback((next: PanelBox | null) => setPanel((before) => (before?.top === next?.top && before?.bottom === next?.bottom ? before : next)), []);
  return (
    <>
      <main className="map" style={{ width: map.size.width - map.rail }}>
        <div className="map-window" style={{ left: -map.rail, width: map.size.width }}>
          <div
            className="stage"
            role="img"
            aria-label={`The stack: ${data.tiers.length} tiers, ${Object.keys(data.clusters).length} clusters and ${tools} tools, as plates, cells and marks.`}
          >
            <Canvas
              key={wrapped ? 'wrapped' : 'flat'}
              frameloop="demand"
              dpr={[1, 2]}
              gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
              camera={{ manual: true, fov: constants.fieldOfViewDegrees, near: 1, far: 5000, position: [300, 700, 900] }}
            >
              <Scene stage={stage} size={map.size} />
            </Canvas>
          </div>
          <Hud size={map.size} layout={pageLayoutOf(map.size)} bare />
        </div>
      </main>
      <div className="zone" data-floating={floating} data-on={emitter !== null} style={{ width: ZONE.bay + ZONE.column }}>
        <Bay emitter={emitter} onPanel={onPanel} />
        <Column active={emitter} spots={spots} onSpots={onSpots} />
        {emitter && spots && panel && <Light spot={spots[emitter]} panel={panel} height={size.height} />}
      </div>
    </>
  );
}

document.documentElement.style.background = TOKENS.stage;
document.documentElement.style.setProperty('--column', `${ZONE.column}px`);
document.documentElement.style.setProperty('--bay', `${ZONE.bay}px`);
document.documentElement.style.setProperty('--stone-top', `${ZONE.stoneTop}px`);
document.documentElement.style.setProperty('--stone-bottom', `${ZONE.stoneBottom}px`);
document.documentElement.style.setProperty('--panel-inset', `${ZONE.panelInset}px`);
document.documentElement.style.setProperty('--panel-gap', `${ZONE.panelGap}px`);

// The tier titles are drawn on a canvas, so the faces must be there before the first one is drawn.
const faces = ['400 26px "Instrument Serif"', '400 11px "Geist Mono"', '400 13px "Geist"', '600 13px "Geist"'];
void Promise.all(faces.map((face) => document.fonts.load(face)))
  .catch(() => undefined)
  .then(() => {
    createRoot(document.getElementById('app')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
