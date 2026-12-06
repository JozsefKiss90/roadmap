# 27: HUD: the DOM overlays, typography and theme integration

**What to build:** The seven DOM overlays (L2.4 tier label, L2.5 notes wedge label, L8.3 hover card, L8.4 legend, L8.5 controls, L8.6 galaxy word, L8.7 hint) become instrumentation on dark glass (spec D11, D6 row M07, D16; D17 step 9): monospaced technical type, 1 px rims, corner brackets, clipped corners on keys and chips, no rounded corners. They are the same dark instruments in both page themes; only the panel header (L8.8, kept) follows the page. The work runs through the design loop with a pass record per pass. Owner decisions O5 and O6 are taken provisionally and recorded.

**Blocked by:** None (can start immediately)

**Status:** wontfix (superseded by spec revision 3 and tickets 32 to 40, 2026-12-06)

- [ ] No element, role, aria attribute, tab order, key handler or anchor changed; hover timing and the chip lift are unchanged; the ticket's section asserts the anchors, aria and tab order
- [ ] In the layout build every HUD text computes to JetBrains Mono and the galaxy word to Unbounded, with no network request and no new font file; no text is below 11 px
- [ ] Computed colours of every in-panel overlay are identical in the dark and the light page theme; legend and hover-card swatches equal the scene colours of the marks they name
- [ ] Every HUD text holds a contrast ratio of at least 4.5:1 against its glass, with the numbers recorded
- [ ] The layout build still builds with each seam matching once, the released v1 file is untouched and still verifies, and the HUD and legend checks pass inside this build at 1440 and 1024
- [ ] Pass records exist in the documented shape, say honestly which stages ran, and the last pass has no open finding above minor (or it is the third); no Figma file was created or edited
- [ ] No overlay newly overlaps another or a gem; the known crowding items are not made worse
- [ ] Geometry fingerprints at rest equal the baseline for every asset of this ticket (spec AC-G2); no period, phase, duration, rate, trigger, state rule or interaction changed (spec D1, D2)
- [ ] Every changed registry entry is one version up and in review, with its approved version unchanged; nothing is marked approved
- [ ] Each asset's tunable numbers are look parameters inside the spec's ranges, colours are palette keys only, and each asset gives a look report that matches its real materials
- [ ] The ticket's own section of the redesign check passes, with the sections for inventory, geometry and budget; typecheck, the Node tests, each asset's page check, the numbered checks that cover these assets and the meta check pass
- [ ] Only look expectations the spec changes were edited in existing checks and tests; the tests AC-G3 names are untouched
- [ ] A visual critique of fresh captures beside the v1 captures, and a technical audit, each end with no finding above minor
- [ ] Each D12 luminance index is inside its range, or the gap is reported with numbers while the parameters stay inside their permitted ranges
