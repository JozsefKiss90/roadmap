# 17: L9 post effects and effects tiers

**What to build:** The meta prototype's effect composer:

- **L9.1 selective-bloom:** bloom only on the bloom layer (L5, L6, L7 and the L1 glows), so text and structure stay crisp.
- **L9.2 scanline-grade:** very light scanlines, a chromatic edge fringe and a vignette.

Also add switching between the high and low effects tiers: the low tier turns bloom off and uses each asset's low-tier variant. Add a frame-time budget check at the Jarvis region size on both tiers.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] Bloom applies only to objects on the bloom layer; structure and labels are not bloomed
- [ ] The scanline grade is barely perceptible and respects reduced motion's flicker rules
- [ ] Switching to the low tier turns bloom off and switches every registered asset to its low-tier variant
- [ ] Frame time stays within budget at the region size on both tiers, measured in Playwright
- [ ] The low tier can be selected for weaker machines and from the URL
