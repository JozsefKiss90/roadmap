# Figma blueprint

How wireframes for 3D views are structured in Figma, so the next agent can read a file through `get_metadata` and restyle it through variables.

Figma holds the **2D layer**: the stage placeholder and everything drawn over it. Camera, lighting and depth are **scene data** and live in the scene spec (below).

## Pages

- **`_Blueprints`** holds the reusable components: stage, safe zones, HUD cards, telemetry overlays. Each exposes its options as component properties (variant, boolean, text).
- **`_Wireframes`** holds the screens, built from instances of those components.

## Names

Every frame, component and instance is named `PREFIX/Name`, with `Name` in PascalCase. The prefix is what the next agent filters on.

| Prefix | What it marks |
|---|---|
| `3D_STAGE` | The placeholder for the rendered 3D viewport, and the frame of a screen that holds it |
| `SAFE_ZONE` | A region of the stage that overlays must stay inside |
| `HUD_SLOT` | A fixed position over the stage that holds a card, e.g. `HUD_SLOT/TopLeftMetrics` |
| `HUD_CARD` | A card component placed in a slot |
| `TELEMETRY` | A live-data overlay |
| `ANNOTATION` | A note or callout for readers, not part of the design |

Write the separator as a single `/` with no spaces: Figma reads it as a group path, so components sort by prefix in the assets panel.

The one exception is a variant. A component set carries the prefix, and Figma names the variants inside it by their properties, as in `State=Hover`.

## Layout

Auto layout is the default. Absolute positioning belongs to the direct children of a `3D_STAGE` frame and to `ANNOTATION` frames.

## Variables

Bind every spacing, radius and fill to a variable in the `Wireframe` collection. Read the current bindings with `get_variable_defs`.

A restyle changes the values of those variables. The Figma plan in use (Starter) allows one mode for each collection, so a restyle cannot be a mode swap: `addMode` fails with "Limited to 1 modes only". On a plan that allows more modes, add the new look as a second mode and swap to it.

## Scene spec

Camera presets, FOV, lighting, depth order and hitboxes go in a JSON scene spec kept beside the scene code that consumes it. The spec is the single source for those values.

The framework map's spec is `framework-map/src/scene-spec.json`. It holds the field of view, the lights, and one camera preset for each distance: `stack`, `tier` and `cluster`. `framework-map/src/scene-spec.ts` describes each field. The spec does not yet hold depth order or hitboxes.

A stage links to the spec in two ways:

- A text component property `camPreset` names the preset key in the spec.
- Shared plugin data under namespace `roadmap`, key `sceneSpec`, holds the spec's repo path. Write it with `setSharedPluginData` and read it with `getSharedPluginData`, both through `use_figma`.

A plain frame cannot hold a component property. So a screen is built from two nodes with the `3D_STAGE` prefix:

- The screen's frame, such as `3D_STAGE/DesktopOverview`. The overlays are its direct children.
- One instance of the `3D_STAGE/Viewport` component inside it, which is the placeholder. This instance is the source of `camPreset` and `sceneSpec`.

The screen's frame holds a copy of both values in shared plugin data, under the keys `camPreset` and `sceneSpec`, so a reader finds them on the frame it starts from. When the two disagree, the instance is right and the frame's copy is corrected.

Node IDs and variable values are read live from `get_metadata` and `get_variable_defs`.

## Before handing off

Run `get_metadata` on each page you touched. The work is done when:

- every frame, component and instance on the page carries one of the prefixes above, except a variant inside a component set,
- every `3D_STAGE/Viewport` instance has `camPreset` set to a key that exists in the spec and `sceneSpec` pointing at a file that exists, and the frame that holds it has the same two values,
- every absolutely positioned node sits directly inside a `3D_STAGE` or is an `ANNOTATION`.
