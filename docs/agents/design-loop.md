# Design loop

How a design change to the framework map moves from brief to Figma to code and back, and which tool owns each step.

The loop runs on the map in `framework-map/`. Its stack and limits are in `PRODUCT.md` under "Capabilities and Constraints".

## Sources of truth

| What | Where |
|---|---|
| Product, users, constraints | `PRODUCT.md` |
| Tokens and component rules | `DESIGN.md` |
| 2D layout and overlays | The Figma file, structured as `docs/agents/figma-blueprint.md` describes |
| Camera, lighting, depth | The scene spec named in the Figma blueprint |
| Tool, tier and cluster data | `tool-discovery/tool-framework.graph.json` |

A value lives in one of these. When two disagree, fix the copy and keep the source.

## Which tool does what

- **Figma reads** go through Framelink (`get_figma_data`, `download_figma_images`). **Figma writes** go through the official Figma MCP (`use_figma`).
- **UI UX Pro Max** is lookup data: it supplies options for palettes, type and patterns.
- **Impeccable** makes the design calls on anything that already exists. **Hallmark** makes them on a page that is new. One page gets one of the two.
- **Playwright** is the only way the loop looks at the running map.

## Stages

| # | Stage | Owner | Output | Gate |
|---|---|---|---|---|
| 1 | Direction | Impeccable (`shape`) or Hallmark | The direction, written into `DESIGN.md` | One direction, with no alternative left open |
| 2 | Wireframe | Official Figma MCP | Frames on `_Wireframes` | The "Before handing off" list in `figma-blueprint.md` |
| 3 | Read | Framelink | Layout data and reference images in the pass folder | Every `3D_STAGE` frame resolves to a preset in the scene spec |
| 4 | Build | Three.js skills, in `framework-map/src` | Changed sources | `npm run typecheck` and `npm test` pass |
| 5 | Observe | Playwright | Screenshots, console log, accessibility snapshot | The page signals ready and has come to rest; no console errors |
| 6 | Judge | Impeccable (`critique`, then `audit`) | Findings in the pass record | No open finding above `minor` |
| 7 | Route | The agent running the loop | Each finding sent to the stage its `owner` names | Loop ends, or the third pass ends and the findings go to the user |
| 8 | Sync back | Official Figma MCP | Figma updated where the code deliberately differs | Figma and the map agree |

### Observe

Serve the map with `npm run dev` in `framework-map/` and open it with the Playwright MCP.

- A view is set through the URL fragment. The named views are in `framework-map/scripts/screenshot-states.mjs`; use those names so a capture can be repeated.
- Wait for `html[data-ready="true"]`, then for motion to end, before capturing.
- Capture at the viewports of the Figma frames being compared.
- Compare by eye and by measured boxes. Headless 3D rendering differs between runs, so pixel differences are not evidence.

`npm run screenshots` is the full gate for a finished ticket. It is heavy; run it once at the end, when the user asks for it.

### Judge

Give Impeccable the capture and the Figma reference image side by side. Add the map's own checks to the findings: `npm run contrast`, `npm run accessibility` and `npm run touch`.

## Pass record

Each pass writes one file, `.scratch/<feature-slug>/design-loop/pass-<n>.json`, and keeps its images beside it.

```json
{
  "feature": "obsidian-obelisk",
  "pass": 1,
  "inputs": {
    "figmaFileKey": "",
    "figmaNodes": ["12:34"],
    "sceneSpec": "",
    "commit": "09dd1f4"
  },
  "captures": [
    { "view": "stack-at-rest", "viewport": "1920x1080", "image": "pass-1-stack-1920.png", "reference": "ref-stack-1920.png" }
  ],
  "checks": { "consoleErrors": 0, "contrast": "pass", "accessibility": "pass", "touch": "pass" },
  "findings": [
    {
      "id": "F1",
      "severity": "blocker | major | minor",
      "owner": "figma | tokens | scene-spec | code",
      "rule": "The rule or principle it breaks, with its source file",
      "evidence": "pass-1-stack-1920.png",
      "status": "open | fixed | accepted"
    }
  ],
  "exit": { "openAboveMinor": 1, "passesLeft": 2 }
}
```

`owner` decides where a finding goes next:

| `owner` | Goes back to |
|---|---|
| `figma` | Stage 2 |
| `tokens` | `DESIGN.md`, then stage 4 |
| `scene-spec` | The scene spec, then stage 4 |
| `code` | Stage 4 |

## When the loop is done

- The latest pass record has `openAboveMinor` at 0, or the third pass has ended and the user has the open findings.
- Every finding marked `accepted` says who accepted it.
- Stage 8 has run: a fresh Framelink read of the Figma frames matches what the map shows.
