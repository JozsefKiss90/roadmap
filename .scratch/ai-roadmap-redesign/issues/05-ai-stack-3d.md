# 05: AI stack in 3D

**What to build:** The page "A few inputs sit under everything". The owner sees the AI stack as layers and pulls them apart in 3D to see who controls which input (OECD competition paper, figure 3).

This is the first 3D page and sets the pattern for the other two (the iceberg and the scale): Three.js through React Three Fiber inside the single self-contained file, as in the obelisk prototype; a still version that says the same thing; and the rule for when the still is shown (reduced motion, 3D unable to start, the exported image).

**Blocked by:** 02.

**Status:** ready-for-agent

- [ ] The stack renders in 3D and its layers separate and close on the owner's action; each layer names who controls it, from ledger rows
- [ ] A still version made with the diagram-design skill (exploded axonometric or layer stack) carries the same claim ids as the 3D version
- [ ] The still is shown under reduced motion, when 3D cannot start, and in the exported image
- [ ] The 3D code ships inside the single file; no request leaves it and the console shows no error
- [ ] The probe reports when the drawing's motion has settled, and the export waits for it
- [ ] The drawing takes its colours from the named tokens
- [ ] The page passes the per-page checks, and the implementing agent reports the frame rate observed on a mid-tier laptop
- [ ] The way a later ticket adds another 3D page is written down briefly beside the code
