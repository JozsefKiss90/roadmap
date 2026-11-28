/**
 * The prototype's entry: one page, one canvas. It reads the branch's graph through the production
 * map's own layout (see vite.config.ts) and never touches the production renderer.
 */
import { Canvas } from '@react-three/fiber';
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NeutralToneMapping } from 'three';
import data from 'virtual:obelisk-data';
import type { WindowSize } from '../../../src/page-layout';
import '../../../src/fonts.css';
import { Hud } from './Hud';
import { Scene } from './Scene';
import { TOKENS } from './spec';
import { constants, makeStage, pageLayoutOf, wrapsAt } from './stage';
import { stepOut } from './store';
import { askedWindow } from './tiles';
import './styles.css';

const windowNow = (): WindowSize => askedWindow ?? { width: window.innerWidth, height: window.innerHeight };

function App() {
  const [size, setSize] = useState(windowNow);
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
  // A phone held upright gets the wrapped layout; the scene is made anew when a window comes to need the other.
  const wrapped = wrapsAt(size);
  const stage = useMemo(() => makeStage(wrapped), [wrapped]);
  const layout = pageLayoutOf(size);
  const tools = Object.keys(data.tools).length;
  return (
    <>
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
          <Scene stage={stage} size={size} />
        </Canvas>
      </div>
      <Hud size={size} layout={layout} />
    </>
  );
}

document.documentElement.style.background = TOKENS.stage;

// The tier titles are drawn on a canvas, so the faces must be there before the first one is drawn.
const faces = ['400 26px "Instrument Serif"', '400 11px "Geist Mono"', '400 13px "Geist"', '500 12px "Geist"', '600 13px "Geist"'];
void Promise.all(faces.map((face) => document.fonts.load(face)))
  .catch(() => undefined)
  .then(() => {
    createRoot(document.getElementById('app')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
