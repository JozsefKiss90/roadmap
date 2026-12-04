# 14: 3D interaction overlays: hover reticle and focus halo (L8.1, L8.2)

**What to build:** The in-scene pointer and focus marks:

- **L8.1 hover-reticle:** four white-cyan laser corner brackets that snap round the hovered element in 120 ms.
- **L8.2 focus-halo:** the existing focus ring, restyled as a slowly turning segmented ring with Greek-key ticks that follows the focus target.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] L8.1 and L8.2 each have a factory, an asset prototype, captures and passing contract checks
- [ ] The reticle follows the pointer over stars, needs, notes, cartouches and plates, and is hidden otherwise
- [ ] The halo stays on the focus while the camera moves
- [ ] Reduced motion: the reticle appears instantly and the halo does not turn
- [ ] Both are "in review" in the registry
