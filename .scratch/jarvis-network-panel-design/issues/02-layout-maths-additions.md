# 02: Layout maths additions: y-spread, cluster ring, sigil ring, centre radius

**What to build:** The pure layout functions the new panel places its assets with. Bring the existing tier, wedge and cluster layout over unchanged. Add to it:

- the deterministic y-spread for crowded free elements (stars, needs, free notes), seeded by id and scaled by local crowding;
- planar, evenly spaced placement of the cluster cartouches inside each wedge;
- placement of the numeral and zodiac sigils on the bezel ring;
- the reserved centre radius.

These functions create no three.js scene objects and are tested in plain Node on the existing prototype's mock dataset (850 tools, 33 needs, 499 edges).

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] For the mock dataset, the existing tier, wedge and cluster positions match the current prototype's
- [x] The y-spread is bounded, the same data always gives the same output, and it never moves an element out of its constellation's angular arc or radial band
- [x] The raised lift and the y-spread add together, and the result still stays inside the arc and band
- [x] Cluster cartouche positions sit on y = 0 and are evenly spaced inside their wedge
- [x] The sigil ring gives one numeral and one zodiac position per tier wedge, with T0 written "N"
- [x] No position the functions produce falls inside the reserved centre radius
- [x] All of the above are covered by Node tests that run without a browser

## Comments

**2026-12-04, orchestrator (merged into `jarvis-panel-01-10` at `56939a2`).** Built in `.scratch/jarvis-network-panel-design/prototype/src/layout/`:

- `existing.ts`: the tier, wedge and cluster layout ported unchanged from the original prototype's `app.js` and `galaxy.js`.
- `spread.ts`: the y-spread. It is bounded by `SPREAD_MAX = 0.12` world units, seeded by id, scaled by crowding, and adds to the raised lift.
- `rings.ts`: the cluster cartouches (evenly spaced, y = 0), the sigil ring (numeral and zodiac per tier at r = 462; T0 is "N"; Tk takes sign k from Aries) and `CENTRE_RADIUS = 70` layout units.

"Positions match the current prototype" is proved against `golden/golden.json`. `golden/make-golden.mjs` produces it by evaluating the original's layout code read-only, so no expected number is typed in by hand.

To check, run `npm install && npm test && npm run typecheck` in the prototype folder (19 Node tests, no browser). There are no assets in this ticket, so nothing waits on owner approval.
