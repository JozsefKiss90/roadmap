---
status: accepted
---

# Jarvis is built from the G kit alone and wears the Obelisk tokens

Jarvis takes its panels and charts from one place, the G kit copied out of FounderOS, and its colour, type and spacing from another, the Obsidian Obelisk in this repo's `DESIGN.md`. The G kit is re-skinned to those tokens. One kit means a FounderOS page fits into Jarvis without rework and a part built for Jarvis fits back. One set of tokens means Jarvis and the framework map it opens read as one product.

## Considered Options

- **A second kit for the shell, such as shadcn/ui or Radix.** Rejected: two kits would need two sets of panel rules, and every FounderOS page brought in later would have to be rebuilt in the second one.
- **The G kit with its own palette.** Rejected: it would put a second skin beside the framework map, and the Obelisk is the look already validated in the map's redesign.
- **The violet or orange of the Jarvis references.** Rejected: the references are frames from someone else's videos. They give the panel arrangement and density, and nothing else.
- **A three.js centre, as all three references have.** Rejected for this increment: the Knowledge Visualizer's metrics and stack findings are designed around the SVG radial, and a second 3D scene would double the frame-rate, fallback and accessibility work the map already carries.

## Consequences

- The G kit's CSS applies under `data-ui="glados"` and names its own palette slots. A mapping from those slots to Obelisk tokens has to be written and kept.
- The Knowledge Visualizer counted on the G kit's five fixed colour slots for its five node kinds. The Obelisk has no such colours. They are chosen in the direction stage of the Agentic OS repo's design loop, may not reuse the four decision-class colours, and each kind also differs by shape.
- This repo's `DESIGN.md` is the source of the tokens. The Agentic OS repo holds a copy that is checked against it.
- Nothing new in Jarvis may import a component from outside the G kit. A part the kit lacks is added to the kit.
