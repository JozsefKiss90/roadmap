# 06: L1 galactic atmosphere: disc dust, galaxy fog, ambient glow, rim glow

**What to build:** The atmosphere layer that makes the panel read as a galaxy:

- **L1.1 disc-dust:** instanced log-spiral dust, one arm per tier wedge, that dims under focus.
- **L1.2 galaxy-fog:** breathing fog, densest mid-disc, with zero density inside the reserved centre radius.
- **L1.3 ambient-glow:** a breathing ambient light.
- **L1.4 rim-glow:** a band beyond the cluster ring, with its arc tinted on tier hover.

Each asset follows the path set by 01.

**Blocked by:** 02, 03, 04

**Status:** ready-for-agent

- [ ] Each of L1.1 to L1.4 has a factory, an asset prototype, captures and passing contract checks
- [ ] Dust arms follow the tier wedges from the layout maths
- [ ] Fog density is zero inside the reserved centre radius, checked through the test hook
- [ ] Hovering a tier tints its arc of the rim glow in the meta prototype
- [ ] Reduced motion: no breathing or rotation; low tier: one fog card
- [ ] Each stays within its budget; all are "in review" in the registry
