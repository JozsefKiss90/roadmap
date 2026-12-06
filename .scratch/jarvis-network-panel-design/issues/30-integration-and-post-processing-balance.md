# 30: Integration and post-processing balance

**What to build:** The nine restyled groups are merged into one panel and balanced as a whole (spec D12, D13; D17 step 10). The bloom (L9.1) and the grade (L9.2) are tuned inside the spec's ranges once the bloom's members are final, and the luminance order is checked across all ranks. This is the lead's work: it needs judgement across every group and the owner's hardware for the performance comparison.

**Blocked by:** 21, 22, 23, 24, 25, 26, 27, 28, 29

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] All nine branches are merged with no conflict left unresolved, and every need the builders reported in the lead's files is handled or listed as open
- [ ] The full suite passes on the merged tree: typecheck, the Node tests, the build, the meta check, every numbered check, the redesign check with all sections, and the layout checks at 1440 and 1024 against the current build
- [ ] The hierarchy assertion holds across all D12 ranks, or each gap is listed with numbers
- [ ] Bloom membership is as D13 says: partial members only where named, and the never-bloom list holds
- [ ] Bloom and grade values are inside their D13 ranges; L9.1 and L9.2 stay in review
- [ ] The WebGL half of the themes assertion holds: the scene is the same in both page themes
- [ ] Draw calls, geometries and textures are inside the D18 budget against the baseline
- [ ] Frame time is compared with a baseline taken on a quiet machine on the GPU; if that cannot be measured, the limitation is recorded and no result is claimed
- [ ] All 47 registry entries are present; the released v1 file is untouched and still verifies; the original prototype's checksums are unchanged
