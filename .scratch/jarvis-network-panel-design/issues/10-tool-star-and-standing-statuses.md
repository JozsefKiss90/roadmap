# 10: Tool star with its standing statuses (L5.1, L6.1 to L6.5)

**What to build:** The star: an instanced octahedral crystal for about 850 tools. Its size comes from authority, as now. It sits at its layout position plus the deterministic y-spread, and it carries every standing status:

- **implemented (L6.1):** full neon, with an ignite when the status changes.
- **raised (L6.2):** the lift of an implemented star, plus a laser light pillar from the plane. The lift adds to the spread.
- **catalogued (L6.3):** an unlit crystal with no glow.
- **faint (L6.4):** how catalogued is drawn under Dim. Under Hide the star is removed, except the focused one.
- **retired (L6.5):** a cracked, desaturated crystal with a dim red diagonal strike.

Hover and click on a star work as today.

**Blocked by:** 02, 03, 04

**Status:** ready-for-agent

- [ ] L5.1 and L6.1 to L6.5 each have a factory or shader state, an asset prototype stepping through every status, captures and passing contract checks
- [ ] The statuses can be told apart by form alone (a capture with colour removed)
- [ ] Stars stay inside their spread bound, arc and band; positions are the same across two loads
- [ ] An implemented star stands on a light pillar at its raised height
- [ ] Catalogued Dim draws faint stars, and Hide removes them except the focused one
- [ ] About 850 stars draw in one instanced call, plus one each for the pillars and the strikes
- [ ] All are "in review" in the registry
