# 23: Obsidian plates, inset cells and crystal marks

**What to build:** The map's three materials, in the plan's order. The eight plates become one sectioned obsidian body, the cells become recesses cut into the same stone, and the marks become crystal cubes that still show a tool's decision step at a glance. Geometry does not move: plates, cells and tool centers stay where the layout puts them (ADR 0002).

The materials and their starting colours are in `.scratch/framework-map/redesign/figma/prompt.md` under "Build the materials in this order". Run each material through stages 4 to 7 of `docs/agents/design-loop.md` and write a pass record for each pass. Compare against the baseline and the specimen from ticket 19.

**Blocked by:** 19, 20, 21

**Status:** ready-for-agent

Plates

- [ ] Each plate has a dark top face, a visible side face and a crisp chamfer, lit by one broad cool-neutral light from the upper left that comes from the scene spec
- [ ] Quiet, moderate and bright edge variants are captured at identical geometry, camera and exposure, and the quietest whose thickness and tier gaps are still visible with glow off is kept; the choice is written under Comments
- [ ] A soft reflection lines up across several separated plates

Cells

- [ ] A cell has a darker floor, a square inner bevel and a weaker reflection than the plate around it
- [ ] A compact cell and a dense cell are captured side by side

Marks

- [ ] Every mark is a cube of the same proportions and orientation, with a tinted or smoked core and restrained facets
- [ ] Committed is solid green, planned has a strong cyan outline, optional has a fine muted lavender outline, and guarded has pink dashed corners with open mid-edges
- [ ] At the stack distance the four glyph silhouettes are still told apart; close in, the cube's sides and bevels show
- [ ] The four marks are captured at matched scale at 1600×1000 with the legend in the frame

All three

- [ ] Measured plate and cell boxes match the baseline record
- [ ] Adjacent glows never merge, and guarded dashes stay open, in the captures at 1920×1080
- [ ] Emphasised and dimmed marks under the filters, the role lens, the need trace and the phase scrub are still told apart
- [ ] `npm run typecheck`, `npm test` and `npm run contrast` pass, and the built file is under 5 MB
- [ ] The latest pass record has no open finding above `minor`, or three passes have run and the open findings are listed under Comments for the user

## Comments
