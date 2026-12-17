# Holographic galaxy panel: mock-up

The Jarvis Network Panel in the language of Rez Infinite: one REZ move per asset type. The brief is
`PROMPT.md`. It asked for the dark theme only. The owner later asked for the light theme too (2026-12-15:
"apply the light mode switch"), so the page's Light | Dark keys switch the whole panel, as L9.7
light-scene does today.

| File | What it is |
|---|---|
| `index.html` | The whole Jarvis page at 1440 × 900 with the mock-up panel, at rest, cluster 3B focused. Opens offline. Any fragment replaces the default focus (for example `#theme=dark` gives the unfocused rest). Dark by default; the Light key, or `#theme=light`, gives the light scene. |
| `crystal.html` | The hero crystal (L4.1, L5.3), lit and unlit, at 1×, 2× and 4×. Dark; `#theme=light` draws it on paper. |
| `compare.png` | Three panels at the same framing: the design loop's pass 4, today's sources (the mock-up's starting point) and the mock-up. Pass 4 predates the sphere, the pyramids and the 864-tool data, so the middle panel shows what the mock-up itself changes. |
| `changes.md` | One line per asset: the attribute, the old and new values and the look param each maps to. Generated from the code. |
| `issues/` | Tickets for the mock-up. `01-obsidian-cluster-crystals.md`: the tier pyramids' obsidian body for the L4.1 crystals. |
| `captures/` | The PNGs `capture.mjs` takes (`today.html` is built, not kept). |

## How it is made

Nothing under `.scratch/jarvis-network-panel-design/` is written. `build.mjs` runs the prototype's own
layout build in memory, bundles the galaxy module again with the files in `src/overrides/` swapped in for
the prototype modules at the same path, and puts that bundle in the page:

- `src/overrides/look/assets/*.ts`: today's look files with some params changed (`src/revise.ts`
  refuses a param today's look lacks).
- `src/overrides/look/lines.ts`: today's vector line plus three moves, off unless a line has a row in
  `src/moves.ts`: the beat (`face.shimmer`), the hot core, lifted toward white in its own hue (`hotThreshold`) and a travelling `band`.
- `src/overrides/assets/l4-cluster-cartouche/factory.ts` and `src/crystal-grains.ts`: today's crystal
  factory, with the glass passes, edge lines and glint line replaced by light grains on the same hull
  (L3.5's construction), and the pad and focus-ring lines by rings of floor grains: the edges are the edge cohort's light, so the crystal is one REZ symbol class
  with the sphere and the pyramids. Its grains' numbers are a new
  `grains` branch of the L4.1 look, added with `src/revise.ts` `extend`. Each crystal is also an obsidian
  stone, with the grains as its hologram (issue 01, the tier pyramids' design below). One instanced body and
  shine per crystal size, placed as the pick proxy is, built on the master hull. The hull is grown by the
  grains' largest clamped jitter (2.5σ, plus a tenth) and flat-shaded (`grownHull`, `flatHull`, tested). The
  crystals' shine is 0.4 of the pyramids' (`SHELL.crystalShine`): their near-upright facets meet the side
  walls at grazing angles and would otherwise read as grey stones. A dimmed cluster's shine dims with it
  (per-instance colour). The crystal grains paint as on the void in either theme; the floor grains follow
  the scene.
- `src/overrides/assets/kit/voxel.ts`, `src/overrides/assets/l2-sigil-ring/outline.ts`, `src/tile-grains.ts`
  and `src/grain-mirror.ts`: today's voxel kit and dial outline, except that the L3.1 authority rings,
  the L2.2 spokes and the L2.3 dial (and its outline) are drawn as light grains. Each tile gets an edge
  cohort round its rim and a faint fill. The rings (not the spokes) spread across and rise off the floor in a derby volume, as the
  outer halo's band does, the crystal's pads and focus ring too. The grains follow the tile mesh's live colours and placements, so
  the factories and their states are unchanged. Their numbers are new `grains` branches of those looks.
- `src/overrides/meta/effects.ts` and `src/patch.ts`: before each render, these advance the shared pulse
  (`src/pulse.ts`, twice L3.5's `face.rate`) and apply the moves that are material settings.
- `src/scene-paint.ts`: the light theme for what the mock-up adds. L9.7 is approved in the prototype, so on
  a light page the scene turns to paper and every once-additive sprite multiplies the paper toward its
  colour instead (`look/blend.ts` `sceneBlend`). The grain materials and the additive material moves
  register here, and the effects override repaints them when the panel changes the scene theme. The
  crystal factory blends its own grains in its `setTheme`, the floor's by the scene theme and the crystals'
  (inside the obsidian) always additive. Each grain look's `light` branch sets how
  densely it stains the paper. The colours are each role's light palette value, today's deeper violets.
- `src/overrides/meta/tier-pyramids.ts` and `src/obsidian-shell.ts`: the obsidian bipyramid asset
  (`framework-map/prototypes/obelisk-r3f/bipyramid-asset.html`) over each L3.5 tier pyramid. The shell has
  the same eight sharp faces, 3% larger than the grains' hull, and is a child of each pyramid's grains, so it
  shares their place, turn and scale. Its body is solid and dark. The far faces are opaque and write depth,
  on the bloom layer too, so the stone hides everything behind it, glow included. Only its own grains
  show, glowing inside it: they lie in front of the far faces. The near faces add only their reflections,
  drawn over the grains. Inside the stone it is dark in either theme, so the grains always paint as on
  the void (additive, dark colours); on paper they would multiply into the black. The panel has no
  environment, so the shell reflects the asset's own studio, turned with the camera so every face shows
  from any viewpoint. The panel's pyramids are steeper than L3.5, so a dim ceiling, floor and side walls
  are added to that studio. `window.holoGhost` (`place(from, at)`, `pyramids()`, `crystals()`) puts the
  ghost camera at a pyramid or a crystal for close-up captures.
- The HUD's CSS numbers come from the revised L2.4 and L8.3 to L8.6 look files. `src/hud.css` holds
  L8.8's.

Under `prefers-reduced-motion` the beat is 0 and the clock stops. The edges hold at their mean brightness
and nothing vibrates.

## Ghost mode

`index.html` has a free-flying camera for close-ups anywhere in the galaxy. Press **G**, or click the
**Ghost · G** key under the panel's controls. `#ghost=on` starts in ghost mode once the reveal rests.

| Input | Does |
|---|---|
| W A S D | fly forward and back, strafe left and right (forward follows where you look) |
| Q / E | down / up |
| mouse | look (click the panel to capture the mouse); without capture, drag or use the arrow keys |
| Shift / Alt | 4× faster / 4× slower while held |
| wheel | flying speed, shown in the help strip |
| Esc | frees the mouse; a second Esc leaves ghost mode |
| G | leaves ghost mode, and the orbit camera comes back where it was |

The camera has no distance, tilt or pan limits, and it passes through everything. The near plane drops
to 0.01, so you can look inside a crystal. While ghost mode is on, the galaxy panel fills the whole window
and everything else goes: the rest of the Jarvis page, the panel's header, and its HUD (legend, controls,
labels, cluster word, hint). Only the Ghost key (top right) and the help strip stay. The orbit, picking,
hover, lean and the R/Esc keys are withheld, and the idle drift holds still. Leaving puts the panel back
in the page at its own size. For true screen fullscreen, press F11 as well. `src/ghost.ts` holds it all. `src/overrides/meta/panel.ts` installs it on today's panel,
and the effects override's render puts the ghost camera in place before each frame.

## Commands

Run these from this folder. They use the prototype's `node_modules`, read-only.

- `node build.mjs`: builds `index.html`, `crystal.html` and `captures/today.html`.
- `node capture.mjs`: takes the captures and `compare.png`, and prints the measured checks.
- `node changes.mjs`: writes `changes.md`.
- `node --test mockup.test.mjs`: runs the tests for the pulse, the moves and `revise`.
- `node ../jarvis-network-panel-design/prototype/node_modules/typescript/bin/tsc -p .`: typechecks the sources.
