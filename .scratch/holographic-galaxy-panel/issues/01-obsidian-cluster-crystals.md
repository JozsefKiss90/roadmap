# 01: Obsidian body for the purple cluster crystals (L4.1)

**Status:** resolved

**Type:** task

**Blocked by:** none

## What to build

Give every cluster crystal (L4.1 cluster cartouche, the purple crystals) the design the tier pyramids got
on 2026-12-17: a **solid dark obsidian body with the hologram as an overlay**. The crystal's light grains
stay exactly as they are and glow inside the stone. The body is opaque and dark, hides everything behind the
crystal (its glow included), and is see-through only for that crystal's own grains. The near faces add a
polished, sharp-edged shine over the grains.

The pattern is already built and working for the L3.5 tier pyramids. Reuse it; do not invent a second one:

- `src/obsidian-shell.ts`: geometry, materials, studio reflection map, camera-locked studio rotation.
- `src/overrides/meta/tier-pyramids.ts`: how a shell is attached to its grains, the draw order, and
  pinning the grains to their dark-theme paint.
- README section on the tier pyramids: the design reasons.

## The principle, as the pyramids do it

| Part | How |
|---|---|
| Body | The hull's **far faces** (BackSide), opaque, writing depth, body colour `#121318`. They hide what lies behind the stone. On the base layer **and the bloom layer**, so they hide glow from behind too. They are far below the bloom thresholds (dark 0.5, light 0.12), so they add no glow. |
| Overlay | The crystal's grains, unchanged. They lie in front of the far faces, so they pass the depth test and glow inside. |
| Shine | The hull's **near faces** (FrontSide), opacity 0 under one / one-minus-source-alpha blending: reflections only, no body, drawn after the grains (higher `renderOrder`), no depth write, base layer only. |
| Fit | The shell is grown just outside the grains' hull, so facet and edge grains on the far side (jittered up to ±2.5σ along their normals) stay in front of the body. For the pyramids that is ×1.03; derive the crystals' margin from `grains.jitter` and `jitterEdge` × the crystal's width, not by eye. |
| Sharp edges | Flat faces, one normal per face (non-indexed), no chamfer. |
| Reflections | The panel has no environment. The shell carries the obsidian studio (PMREM, built once from the panel's renderer), rotated with the camera, so every face reads from any viewpoint. |
| Theme | Inside the stone it is dark in either theme, so the grains always paint as on the void (additive, dark colours). On paper they would multiply into the black body and vanish. |

## What is different for the crystals (read before coding)

1. **Batched, not cloned.** The crystal factory (`src/overrides/assets/l4-cluster-cartouche/factory.ts`)
   draws all crystals as two grain objects (`crystals:grains` lit, `crystals:grains-unlit`), with every
   cluster's hull at **both** sizes in one geometry. The vertex shader picks the size the cluster's state
   asks for, so the lit rule, hover, focus and dim change no geometry. Build the shell as **InstancedMeshes**
   (one body, one shine), one instance per cluster. Place them exactly as the pick proxy is placed
   (`placeProxy`, lit or unlit size), and update an instance when the cluster's lit state changes.
2. **Hull.** Use the master crystal's hull (`crystalShape` / `crystalGeometry` in
   `assets/l4-cluster-cartouche/crystal.ts`, through `@proto/`), made flat-shaded, not the pyramid's
   eight faces. Its proportions differ from L3.5 and from the tier pyramids. Check that the studio, with the
   panel's ceiling, floor and side-wall fills, gives each facet its own charcoal. If it doesn't, add fills
   in `obsidian-shell.ts` that are named as the crystals' own.
3. **Theme.** The crystal grains are theme-painted inside the factory's own `setTheme` (`sceneBlend`). They
   must stay additive and in their dark colours on both themes, as the pyramids' grains do. The floor grains
   (pads, focus ring) are **outside** the stone and keep today's theme behaviour.
4. **States.** Hover, focus and dim act on the grains today. The body stays as it is in every state. The
   shine may follow dim (multiply its reflection by the dim factor) so a dimmed cluster doesn't out-shine the
   focused one. That is the default; flag it for the owner.
5. **Picking.** The pick proxy stays the only pick target. Picking takes an explicit, non-recursive list, so
   the shell meshes must not be added to it.
6. **The crystal page.** `crystal.html` (`src/crystal-page.ts`) builds the same factory, so it gets the body
   too. Its lit and unlit cells at 1×, 2× and 4× are the review frames.

## Refactor allowed

Generalise `createShells` in `src/obsidian-shell.ts` to take the hull geometry and to give either per-object
meshes (the pyramids) or instanced meshes (the crystals). The tier pyramids must render identically
afterwards (compare `captures/shell-*-dark.png` and `-light.png` before and after).

## Out of scope

- Any file under `.scratch/jarvis-network-panel-design/` (the mock-up only overrides).
- The grains' look numbers, the floor pads, the focus ring, the glint and the band.
- The L3.4 centre sphere.

## Decisions for the owner (defaults in brackets)

- Unlit crystals get the body too. [yes: every cluster is stone; the lit ones glow brighter inside]
- The shine follows dim. [yes]
- The body colour is the pyramids' `#121318`, or a dark violet nearer the crystals' old obsidian interior.
  [`#121318`, so the crystals and the pyramids read as one material]

## Acceptance

- [x] Every crystal shows a solid dark body. Objects and glow behind a crystal are hidden; its own grains
      glow inside it, near and far side, dark and light theme.
- [x] The near faces shine with sharp, distinct facets, from the orbit camera and in ghost close-ups from
      several sides (use `window.holoGhost.place`, `pyramids()`, or an equivalent hook for a crystal).
- [x] Lit and unlit sizes, hover, focus, dim, the focus pulse and picking behave as before.
- [x] Tier pyramids are unchanged after the `obsidian-shell.ts` refactor.
- [x] `node --test mockup.test.mjs` passes, `tsc -p .` is clean, `node build.mjs` builds, and
      `node capture.mjs` passes its checks with no page errors. Its unlit/lit edge luminance check may
      need its expectation revisited now that the body sits behind the grains; say so if it moves.
- [x] README: the crystal section says the crystal is an obsidian body with a grain overlay. New captures
      `captures/crystal-obsidian-{dark,light}.png` plus a ghost close-up.

## Comments

## Answer

Built with the owner defaults: unlit crystals also get the body, the shine follows dim, and the body is `#121318`.

- `src/obsidian-shell.ts`: `createShells` now takes an `instanced(hull, count, order)` variant as well as `shell()`. The studio map is cached per renderer. `grownHull` and `flatHull` are tested in `mockup.test.mjs`. The tier pyramids are unchanged.
- The crystal factory override adds one instanced body and shine for each crystal size, placed the way the pick proxy is. The hull grows by 2.5σ of the larger jitter × w, plus 10%.
- The crystal grains always paint dark. The floor grains keep the theme, including their own hot colour.
- Deviation: the crystal shine is 0.4 of the pyramids' (`SHELL.crystalShine`). At full strength the upright facets reflect the side walls at grazing angles, so the stones read as grey.
- `capture.mjs`: the Light-key blend check is split in two. Grains outside the obsidian multiply, and the 2 crystal grain objects stay additive. Captures: `captures/crystal-obsidian-{rest,lit,unlit,lit-side}-{dark,light}.png`.
- Pyramids unchanged by the refactor: `obsidian-shell.ts` was new in this same change, so git has no earlier version to compare. I retook `captures/shell-*` after the refactor and they match the shots taken before it.
- The capture.mjs check that unlit edge luminance stays at most a third of lit still passes (unlit/lit = 0.132), so its expectation did not move.
- Captures deviation: the ticket asked for `crystal-obsidian-{dark,light}.png`. I delivered four views per theme instead (`rest`, `lit`, `unlit`, `lit-side`), which include the ghost close-ups.
- Shine and dim: the shine gain switches as soon as `paint` runs; it does not ease in.
- A test now grows the hull with the factory's margin rule and checks that every grain of three clusters, lit and unlit, lies inside it.
- Not covered: the L5.3 legend icon reuses this factory, so it now carries the stone too. Its legend slot ("Cluster, at the rim") already showed no visible icon before this change, in both themes, so this is not a regression and is left for a later ticket.
