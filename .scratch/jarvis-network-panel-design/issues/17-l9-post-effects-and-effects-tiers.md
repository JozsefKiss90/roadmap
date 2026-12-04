# 17: L9 post effects and effects tiers

**What to build:** The meta prototype's effect composer:

- **L9.1 selective-bloom:** bloom only on the bloom layer (L5, L6, L7 and the L1 glows), so text and structure stay crisp.
- **L9.2 scanline-grade:** very light scanlines, a chromatic edge fringe and a vignette.

Also add switching between the high and low effects tiers: the low tier turns bloom off and uses each asset's low-tier variant. Add a frame-time budget check at the Jarvis region size on both tiers.

**Blocked by:** 03, 04

**Status:** resolved

- [x] Bloom applies only to objects on the bloom layer; structure and labels are not bloomed
- [x] The scanline grade is barely perceptible and respects reduced motion's flicker rules
- [x] Switching to the low tier turns bloom off and switches every registered asset to its low-tier variant
- [x] Frame time stays within budget at the region size on both tiers, measured in Playwright
- [x] The low tier can be selected for weaker machines and from the URL

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-11-20` at `4031ff3`, worktree commits `ac5b55f`, `63275cd` and `582b5ac`).**

### What was built

- **L9.1 selective bloom** (`src/effects/l9-selective-bloom/effect.ts`, `LayerBloomEffect`):
  - Each frame the effect redraws the scene into a half-size buffer, with the camera seeing only layer 11 (the bloom layer). Only that buffer feeds the threshold and the blur.
  - postprocessing's `SelectiveBloomEffect` was not used: it masks by depth, so it loses additive sprites that write no depth.
  - An object can bloom only in part through `userData.bloomSource(on)`. The L2.3 glyphs use this, so only an ignited glyph's neon blooms.
  - The meta prototype and `src/asset-pages/AssetPage.tsx` both use it. The light-theme washout on the asset pages is gone.
- **L9.2 scanline grade** (`src/effects/l9-scanline-grade/effect.ts`):
  - scanlines at 4.5 % every 3 px, a 0.0016 UV corner fringe and a 16 % vignette;
  - no time term, so it never flickers.
- **Effect records:** L9.1 and L9.2 have records (`src/effects/<id>/meta.ts`, `defineEffect`), `in review` at v1.
  - The meta page runs an effect only when it is approved or named in `--approve`. The shipped `dist/meta.html` runs no composer.
- **Tiers** (`src/meta/effects.ts`):
  - `#tier=high|low` sets the tier, and changing the fragment switches it live.
  - With no tier in the URL the page is on `auto`: it starts high and drops to low for the rest of the visit if more than half of 180 frames are slower than 50 ms.
  - The low tier turns the composer off, and every one of the 35 composed assets is given `tier: 'low'`.
- **Frame-time budget:** 16.7 ms a frame (60 fps) on both tiers, in `look.effects`. The check passes when the median frame interval is within the budget and 95 % of frames are within twice it.

### Commands

Run from the prototype folder:
- `node scripts/check-meta-17.mjs`, 21 checks. Flags: `--no-build`, and `--no-fallback` to skip the slow part. It measures:
  - the bloom pass's camera mask is 2048, so it sees layer 11 only;
  - which objects are on that layer (L1.1, L1.4, L2.3 glyphs, L5, L6, L7.1, L7.3), and that no structure is;
  - the asset page's bloom;
  - frame time at 808 × 640 on both tiers;
  - the software-renderer fallback.
- On the integration branch the frame-time result was median 16.7 ms and 95th 16.8 ms on both tiers, with each frame's own work about 1 to 1.7 ms.
- The budget check needs a GPU, and launches Chromium with Vulkan flags. On a machine with only software rendering that verdict fails, and says why.

### Shared-file edits

- `src/meta/panel.ts`: `fx = createEffects(...)`, and in `tick`, `fx.received` / `fx.render` / `fx.sample`. The merge conflicted with ticket 14's `busy()` line; both were kept.
- `src/meta/main.ts`: `tier` stays in the fragment. It conflicted with ticket 12's `notes=demo` line; both were kept.
- `src/meta/hook.ts`: `assets()` reports L9.1 and L9.2 as on or off, and there is a new `effects()` member.
- `src/registry.ts`: an `EFFECTS` list under `// L9`.
- `src/look/index.ts` and `src/contract.ts`: `frameMs` and `fallbackMs`.
- `AssetPage.tsx` and the asset page hook: `LayerBloom`.
- Asset factories:
  - L1.1 and L1.4: `layers.enable(bloom)`;
  - L2.3: `uBloomOnly` and `bloomSource`.
- All asset captures that existed on the branch were redone with selective bloom.

### Waiting on the owner

L9.1 and L9.2 are `in review` at v1.

### For the owner to rule on

- **Budget figure:** the spec gives no number, so 60 fps was chosen.
- **Automatic fallback:** the `auto` tier's drop to low was this ticket's choice for weaker machines. There is no on-screen tier control.
- **Grade under reduced motion:** the grade stays on, because it never flickers. Turning it fully off is a one-line change.
- **Bloom beyond the spec's list:** L0.4's streak and L2.3's ignited glyphs bloom, though L9.1's list doesn't name them.
- **Page scan lines:** the page's own CSS scan lines stay alongside L9.2.
- **Occlusion:** the bloom ignores what is in front, so a glow could show through an opaque plate. It is not visible with this layout.
- **Captures to redo:** the captures of tickets 11 to 14 were taken before selective bloom. The orchestrator recaptures them at the owner gate.
