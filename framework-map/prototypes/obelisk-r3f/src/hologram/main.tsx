/**
 * The stack with the obelisk in the rail's place. The page opens on the obelisk alone, in the middle
 * and at its full size, with the stack off. Its power mark calls the stack up: the stone turns once
 * about itself and goes to a column of its own at the right of the page, a little smaller, and the
 * stack comes up in the room it left. There it projects what the rail held (search, lens, filters,
 * outline) and the selected tool as flat holograms into the bay beside it. The bay has no ground of
 * its own: the stack is drawn under it, up to the column, and keeps its picture clear of the bay
 * while a hologram is on, as it does for the detail card. The title lies in one line at the foot of
 * the page, under the legend.
 *
 * The scene lays its picture out for a window with a rail at its left. Here that window is the room
 * left of the column with the rail's width added, and it is hung so the rail's part of it lies off
 * the page: the camera arithmetic is the production map's, with this page's own margins.
 */
import { Canvas } from '@react-three/fiber';
import { StrictMode, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NeutralToneMapping } from 'three';
import data from 'virtual:obelisk-data';
import { railPxAt } from '../../../../src/page-layout';
import type { WindowSize } from '../../../../src/page-layout';
import '../../../../src/fonts.css';
import '../marcellus.css';
import { Hud } from '../Hud';
import { Scene } from '../Scene';
import { constants, makeStage, page, pageLayoutOf, underBar, wrapsAt } from '../stage';
import { stepOut, useView } from '../store';
import '../styles.css';
import { applyTheme } from '../theme';
import { hang, isTurned, laidWindow } from '../turn';
import { Bay } from './Bay';
import type { Projected } from './Bay';
import { Column, DOCKED, FILL, STONE_ASPECT } from './Column';
import './hologram.css';

/** The bay the obelisk projects into, the clear space round the stone in its column, and round a hologram in the bay. */
const ZONE = { bay: 320, stonePad: 10, panelInset: 16 };

// The stack's margins on this page: the legend and the title lie at the lower left, under the tier
// labels, so the stack may come nearer the foot of the window than on the stack page.
page.cardBeside = false;
page.inset = { top: 40, right: 14, bottom: 34 };
page.roman = true;
// Under the bar the stack has the window to itself: the bar is there only for a tier or a cluster, and the foot holds the title alone.
page.bar = { inset: { top: 30, right: 12, bottom: 20, left: 16 }, focusTopPx: 14 };
page.bayPx = ZONE.bay;
page.nameScales = [1, 0.86, 0.72, 0.6, 0.5];
page.nameClearPx = 10;

/** The stone at its full size fills the window's height; this is the width its picture needs, within reason. */
const stoneWidthAt = (height: number, least: number): number => Math.min(340, Math.max(least, Math.round(((height - 2 * ZONE.stonePad) * FILL.height * STONE_ASPECT) / FILL.width)));

const TIERS = data.tiers.map((tier) => ({ id: tier.id, label: tier.label }));


/** The window the scene is laid out for, and how much of its left lies off the page. */
function mapWindow(size: WindowSize, zone: number): { size: WindowSize; rail: number } {
  for (const rail of [constants.railPx, constants.railIconsPx, 0]) {
    const asked = { width: Math.max(320, size.width - zone + rail), height: size.height };
    if (railPxAt(asked, constants) === rail) return { size: asked, rail };
  }
  return { size: { width: Math.max(320, size.width - zone), height: size.height }, rail: 0 };
}

function App() {
  const [size, setSize] = useState(laidWindow);
  const view = useView();
  // The scene's values are set to the mode before anything is made with them; the scene is made again for a new mode.
  applyTheme(view.theme);
  useEffect(() => {
    const onResize = (): void => setSize(laidWindow());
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
  // The column kept for the stone beside the stack is as wide as the smaller stone that stands there.
  // A small window keeps no more room for the stone than its picture and its buttons need.
  const stoneWidth = stoneWidthAt(size.height, size.width < constants.narrowBelowPx ? 104 : 170);
  const column = Math.round(stoneWidth * DOCKED);
  const map = useMemo(() => mapWindow(size, column), [size, column]);
  const wrapped = wrapsAt(map.size);
  const stage = useMemo(() => makeStage(wrapped), [wrapped]);
  const tools = Object.keys(data.tools).length;
  // The cap projects the selected tool; otherwise the mark that is on projects its own.
  const power = view.power;
  const emitter: Projected | null = !power ? null : view.selected ? 'tool' : (view.about?.type ?? view.holo);
  const layout = pageLayoutOf(map.size);
  // Under the bar the legend would lie on the stack, so there it is on only when asked for.
  const legend = view.legend ?? (layout === 'full' || layout === 'compact');
  const bar = underBar(map.size);
  useLayoutEffect(() => hang(document.getElementById('app')!, size), [size]);
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--column', `${column}px`);
    root.setProperty('--rail', `${map.rail}px`);
    // The stone's picture keeps its full width: it lies about the middle of the column, or of the page.
    root.setProperty('--stone-width', `${stoneWidth}px`);
    root.setProperty('--stone-shift', `${power ? (stoneWidth - column) / 2 : -(size.width - stoneWidth) / 2}px`);
    // The legend keeps clear of the column, and of the bay while a hologram is on.
    root.setProperty('--legend-room', `${Math.max(200, size.width - column - (emitter ? ZONE.bay : 0) - 40)}px`);
  }, [column, stoneWidth, power, map.rail, size.width, emitter]);
  return (
    <>
      <main className="map" data-on={power} inert={!power} style={{ width: map.size.width - map.rail }}>
        <div className="map-window" style={{ left: -map.rail, width: map.size.width }}>
          <div
            className="stage"
            role="img"
            aria-label={`The stack: ${data.tiers.length} tiers, ${Object.keys(data.clusters).length} clusters and ${tools} tools, as plates, cells and marks.`}
          >
            <Canvas
              key={wrapped ? 'wrapped' : 'flat'}
              resize={{ offsetSize: isTurned() }}
              frameloop="demand"
              dpr={[1, 2]}
              gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
              camera={{ manual: true, fov: constants.fieldOfViewDegrees, near: 1, far: 5000, position: [300, 700, 900] }}
            >
              <Scene key={view.theme} stage={stage} size={map.size} roomAtRight={emitter !== null} />
            </Canvas>
          </div>
          <Hud size={map.size} layout={layout} bare legend={legend} />
        </div>
      </main>
      <div className="zone" style={{ width: ZONE.bay + column }}>
        <Bay emitter={emitter} />
        <Column legend={legend} power={power} tiers={TIERS} />
      </div>
      <header className="page-foot" data-on={power} data-short={bar}>
        <h1>Agentic OS tool framework</h1>
        <span>Obelisk · holograms</span>
        <span>
          Data {data.generated} · Build {__BUILD_ID__}
        </span>
      </header>
    </>
  );
}

document.documentElement.style.setProperty('--stone-pad', `${ZONE.stonePad}px`);
document.documentElement.style.setProperty('--panel-inset', `${ZONE.panelInset}px`);

// The tier titles are drawn on a canvas, so the faces must be there before the first one is drawn.
const faces = ['400 26px "Marcellus"', '400 26px "Instrument Serif"', '400 11px "Geist Mono"', '400 13px "Geist"', '500 12px "Geist"', '600 13px "Geist"'];
void Promise.all(faces.map((face) => document.fonts.load(face)))
  .catch(() => undefined)
  .then(() => {
    createRoot(document.getElementById('app')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
