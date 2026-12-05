# 37: The design loop's direction stage for Jarvis

**What to build:** Jarvis gets its look through the Agentic OS repo's own design loop, from the brief, with Hallmark setting the direction. The stage decides what the spec left to it and writes the chosen values into the kind registry and the token file, replacing the prototype's placeholders. See the [Jarvis spec](../spec-jarvis.md), sections "Design loop" and "Drawing status", and the roadmap repo's design loop and Figma blueprint docs.

**Blocked by:** 24

**Status:** done

- [x] The design loop, the Figma blueprint (without the 3D layer), the contrast and accessibility checks and the named-view screenshot script are moved into the Agentic OS repo and adapted to Jarvis.
- [x] A brief for Jarvis is written, and Hallmark sets the direction from it, using the dark violet reference for arrangement and density and the light one for bar lists, copying no text, mark, colour or brand from any of them.
- [x] The five node-kind colours and shapes are chosen. None reuses the four decision-class colours, and each kind differs by shape as well as colour.
- [x] The status marks (implemented, retired, and the attention, active and idle marks for later) are chosen.
- [x] Where the brain observatory goes at 1024 px is decided.
- [x] The chosen values are written into the kind registry and the Obelisk mapping, and the pass is recorded in the loop's pass record with named-view screenshots.

**Build notes:** Drafted by an agent on branch `ticket-37` of the Agentic OS repo (commit `fe402de`), merged into `jarvis-34-38`. The owner confirmed all ten choices in `docs/design/jarvis-direction.md` on 2026-12-03 (commit `47234f7`). Brain observatory at 1024 px: a full-width row under Usage and the skills catalogue, with the two-column layout from 1024 to 1279 px. Still open as work, not as decisions: pass 1's findings F1 (the edges, ribbons and Timeline still wear the kit's placeholder chart colours, some of them decision-class colours) and F2 (galaxy labels at about 8 px), and the Figma steps 2, 3 and 8, which are the owner's.
