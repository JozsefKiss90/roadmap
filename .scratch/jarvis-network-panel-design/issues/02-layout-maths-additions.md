# 02: Layout maths additions: y-spread, cluster ring, sigil ring, centre radius

**What to build:** The pure layout functions the new panel places its assets with. Bring the existing tier, wedge and cluster layout over unchanged. Add to it:

- the deterministic y-spread for crowded free elements (stars, needs, free notes), seeded by id and scaled by local crowding;
- planar, evenly spaced placement of the cluster cartouches inside each wedge;
- placement of the numeral and zodiac sigils on the bezel ring;
- the reserved centre radius.

These functions create no three.js scene objects and are tested in plain Node on the existing prototype's mock dataset (850 tools, 33 needs, 499 edges).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] For the mock dataset, the existing tier, wedge and cluster positions match the current prototype's
- [ ] The y-spread is bounded, the same data always gives the same output, and it never moves an element out of its constellation's angular arc or radial band
- [ ] The raised lift and the y-spread add together, and the result still stays inside the arc and band
- [ ] Cluster cartouche positions sit on y = 0 and are evenly spaced inside their wedge
- [ ] The sigil ring gives one numeral and one zodiac position per tier wedge, with T0 written "N"
- [ ] No position the functions produce falls inside the reserved centre radius
- [ ] All of the above are covered by Node tests that run without a browser
