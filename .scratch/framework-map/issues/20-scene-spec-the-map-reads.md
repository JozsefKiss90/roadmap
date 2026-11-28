# 20: Scene spec the map reads

**What to build:** One JSON scene spec that holds the map's camera presets and lighting, read by the map in place of values written in its code. The map looks and behaves exactly as before. This makes the redesign's lighting work a change to data, and gives each `3D_STAGE` frame in Figma a preset to point at.

`docs/agents/figma-blueprint.md` describes what the spec holds and how Figma links to it.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] A scene spec file exists beside the scene code, holding a named camera preset for each distance (stack, tier, cluster) and the current lights
- [x] The map takes those values from the spec; none of them is still written in the code that used them
- [x] The spec is inlined by the build, so the built map is still one self-contained file under 5 MB (ADR 0003)
- [x] A test fails when the spec lacks a preset the map asks for
- [x] The Figma blueprint names the spec's path
- [x] `npm run typecheck` and `npm test` pass, and captures of the stack at rest, one tier and one cluster show no visible change from before

## Comments

### 2026-11-28: done

**The spec.** `framework-map/src/scene-spec.json` holds the field of view, a camera preset for each of `stack`, `tier` and `cluster`, the limits the tier and cluster distances share, and the lights. `src/scene-spec.ts` types it and gives a preset by name.

**How the map reads it.**

- `src/constants.ts` takes its 21 camera values from the spec. It keeps the keys, so the dev tuning panel and `src/page-layout.ts` work as before.
- The turn at the tier and cluster distances was a literal `0` in `src/scene.ts`. It is now the preset's `turnDegrees`.
- `src/scene.ts` gives the renderer the lights the spec lists.

**The lights.** The map set no lights of its own. The renderer, 3d-force-graph, added two by default: an ambient light and a directional one from above. The spec now holds those two with the same values. Nothing the map draws today takes light, so they change no pixel yet.

**Checks.**

| Check | Result |
|---|---|
| `npm run typecheck` | passes |
| `npm test` | 523 unit tests and 23 generator tests pass |
| `npm run build` | publishes one file of 2.98 MB, under the 5 MB limit |
| Missing preset | `src/scene-spec.test.ts` fails the map's request for a preset the spec lacks |
| Captures | 12 captures of the new build, compared with the ticket 19 baseline |

The captures cover the stack at rest, the T6 tier and two clusters at three viewports. Every plate corner, cell corner and mark centre is at the same pixel as in the baseline: 6,618 coordinates, with no move. The four phone captures are the same byte for byte. In each desktop capture 346 pixels differ, all inside the build stamp in the rail, which now reads `5b03a65+`. The captures and their record are in `.scratch/framework-map/design-loop/ticket-20/`.

**Also changed.** `docs/agents/figma-blueprint.md` names the spec's path. `framework-map/README.md` and the tuning panel's comment say where a settled camera value goes. `capture-baseline.mjs` takes a folder to write to, so a later ticket can capture the same views.

**Not in the spec.** The blueprint also lists depth order and hitboxes. This ticket asked for camera presets and lights, so the spec holds neither yet, and the blueprint says so.

**Left for a person.** `framework-map.html` at the repository root is rebuilt and not committed.
