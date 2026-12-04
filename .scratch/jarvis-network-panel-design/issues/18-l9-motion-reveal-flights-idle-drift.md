# 18: L9 motion: extended reveal, camera flights, idle drift

**What to build:** The panel's motion:

- **L9.3 reveal-sequence:** on first load the void fades in, the plates settle and the stars ignite from the centre outward, over 1.5 to 2.5 seconds.
- **L9.4 camera-flight:** the existing spherical orbit-tween flights, kept with an ease-out.
- **L9.5 idle-drift:** after 20 seconds untouched the disc turns about 0.5 degrees a second, and stops on any input.

Reduced motion makes the reveal instant, the flights jump cuts and the drift off.

**Blocked by:** 07, 10

**Status:** ready-for-agent

- [ ] The reveal plays once on load in the described order and ends at rest, with the ready signal after rest
- [ ] Focus changes fly the camera along an orbit with ease-out, as in the current prototype
- [ ] Idle drift starts after 20 seconds without input and stops on pointer, wheel or key input
- [ ] Reduced motion: instant reveal, jump-cut flights, no drift, and no running animation
