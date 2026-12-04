# 13: L7 cross-references: serve arcs, focus beams, constellation ribbons

**What to build:** The edges:

- **L7.1 serve-arcs:** thin violet laser arcs from implemented tools to the needs they serve, dimmed under focus.
- **L7.2 focus-beams:** the existing one-hop and two-hop neighbourhood of a focus, drawn as bright laser beams with light pulses travelling along them; one-hop is brighter than two-hop. Unrelated stars dim and sink a little under focus.
- **L7.3 constellation-ribbons:** soft arcs between constellations, with width by reference count, brightened when they relate to the focus.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] L7.1 to L7.3 each have a factory, an asset prototype, captures and passing contract checks
- [ ] Focusing a node shows exactly its one-hop and two-hop neighbourhood, matching the current prototype's sets
- [ ] Unrelated stars dim and sink under focus, and return on Escape
- [ ] Reduced motion: no travelling pulses or flow
- [ ] Each stays within its budget (1, 2 and 1 calls); all are "in review" in the registry
