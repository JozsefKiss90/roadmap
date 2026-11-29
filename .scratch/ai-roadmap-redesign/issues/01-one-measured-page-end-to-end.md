# 01: One measured page, from ledger to checked image

**What to build:** The tracer bullet for the AI disruption infographics (see `spec.md` in this feature's folder). One page, "Tasks have already moved" (page 10 of the page plan), exists end to end: the owner opens one self-contained file by double-click with no network, sees the page with its headline, act marker, evidence grade and source marks, and gets a 1920×1080 image of it. The page draws the ten-year changes in the four task kinds from the OECD work-organisation study's survey figures, and every number on it comes from a row in the claims ledger.

This ticket fixes the shapes every later ticket uses: the claims ledger's row format, the named tokens taken from the repo's style guide, the fixed 16:9 page panel, the single-file build, the read-only probe, the check command and the export. Follow the obelisk prototype for the single-file build and the probe, and the earlier infographic work for the check and export.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [x] A claims ledger exists as a data file with the row format from the spec (id, wording, value and unit, source, place in the source, grade, related claim ids, pages that use it, what the measure leaves out), holding the rows this page needs
- [x] The page's central drawing is made with the diagram-design skill and kept as a standalone source beside the assembled set
- [x] No colour or font value is written into the page or the drawing; all come from named tokens that take their values from the style guide
- [x] The page holds a headline that states the finding, an act marker, the grade (measured), source marks that can be opened, and at most 60 words outside the drawing's labels
- [x] The set builds to one self-contained file that makes no outside request and logs no console error
- [x] The built file exposes a read-only probe that reports the page list, the current page, the claim ids drawn on it and whether motion has settled
- [x] One check command opens the built file in a headless browser and runs all nine measurements from the spec's testing decisions; all pass except the two that need the whole set (page count and act cover; planning items pointing to earlier pages), which are reported as expected failures
- [x] The export writes one 1920×1080 image for the page, and the implementing agent has viewed it and reports no overlap, clipped text or placeholder
- [x] Under reduced motion the page shows a still that carries the same claim ids

## Done

- Build, check and export: `npm run build`, `npm run export` and `npm run check`, run from `infographics/`. The built file is `ai-disruption-infographics.html`, the image is `export/10-tasks-have-moved.png` and the ledger is `ledger.json`. The drawing source is `diagrams/10-tasks-have-moved.html`, generated from the ledger. The tokens are `diagrams/tokens.css`, generated from `references/style-guide.md`.
- The check reports three expected failures, not two. Measurement 8 (avoid lists) has nothing to measure until the feature glossary exists (ticket 02), so it is reported as an expected failure rather than an empty pass. It switches itself on when `GLOSSARY.md` appears.
- Open for the owner: the act marker and measurement 1b use the eight act labels from the spec's page plan (Frame, the six acts, Record). The text of the spec says "six acts".
