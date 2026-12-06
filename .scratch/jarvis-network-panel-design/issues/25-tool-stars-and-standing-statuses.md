# 25: Tool stars and their standing statuses

**What to build:** The tool star (L5.1) and the looks its factory draws (L6.1 implemented, L6.2 raised, L6.3 catalogued, L6.4 faint, L6.5 retired) are restyled (spec D12, D6 row M05, D14 rows L5.1 and L6.1 to L6.5; D17 step 7, first batch): a darker glass face, a crisp edge at a constant screen-space width, the glow core kept. The implemented star stays the bright, clean green point of the panel and the luminance reference for everything else.

**Blocked by:** None (can start immediately)

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] The implemented star's edge peak is exactly the reference (index 1.00), read from the look report and the shader
- [ ] The forms table keeps its order and every pairwise distinction; the faint opacity 0.4 and the catalogued and faint scales are unchanged
- [ ] Catalogued, retired and faint indices are inside their D12 ranges, or the gap is reported
- [ ] Hover, focus and a legend highlight stay one level, brought into 1.1 to 1.4; the dim of unrelated stars under a focus is unchanged
- [ ] The raised pillar is a hairline signal path; the retired strike keeps its colour and stays off the bloom layer
- [ ] Every status is told apart at the rest camera and in the legend icons; nothing clips to white under the bloom
- [ ] Every export other assets import keeps its name, signature and meaning
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
