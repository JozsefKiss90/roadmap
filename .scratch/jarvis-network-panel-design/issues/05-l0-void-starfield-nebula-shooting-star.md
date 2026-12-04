# 05: L0 void: far starfield, nebula veils, shooting star

**What to build:** The rest of the void layer:

- **L0.2 far-starfield:** three instanced point shells with per-shell parallax as the camera turns, and twinkle.
- **L0.3 nebula-veils:** two or three low-alpha noise billboards.
- **L0.4 shooting-star:** an occasional laser streak.

Each asset follows the path set by 01: a factory, an asset prototype, captures, contract checks and a registry entry. Each meets the budget and the low-tier and reduced-motion variants in the spec's L0 table.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] Each of L0.2, L0.3 and L0.4 has a factory, an asset prototype stepping through its states, captures and passing contract checks
- [ ] The far starfield's shells move against each other as the camera turns
- [ ] Low tier: one star shell and no nebulae; reduced motion: no twinkle, no drift, no shooting star
- [ ] Each stays within its budget from the spec (about 6,000 points in 3 calls; up to 3 calls; 1 call)
- [ ] All three are "in review" in the registry, and the meta prototype draws them once approved
