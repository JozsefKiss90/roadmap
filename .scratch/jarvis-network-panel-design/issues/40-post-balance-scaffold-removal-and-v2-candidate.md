# 40: Post, balance, scaffold removal and layout v2 candidate (S5)

**What to build:** The whole real panel matches the direction frame, and the owner gets the review candidate (spec revision 3, D5, D13, D16, AC-8):
- the post-processing (L9.1, L9.2) is retuned against the frame;
- the motion entries (L9.3 to L9.5) are checked unchanged;
- the composed hierarchy is measured;
- the S0 scaffold is removed;
- the Jarvis layout v2 candidate is built with before and after captures and a report.

Nothing is approved or released by this ticket.

**Blocked by:** 33, 34, 35, 36, 37, 38, 39

**Status:** resolved

**Read first:** spec D0, D5, D13, D16, D17 and the whole Testing section. The direction frame images and references 01 to 04.

- [ ] Bloom members and non-members follow D5; scanlines are 0; the low tier has no bloom and still reads as the frame's language
- [ ] AC-8 holds on the composed real panel at rest, in rendered luminance, with numbers in the report
- [ ] The composed real panel (with no direction fragment) and `#direction=s0` are captured side by side. Every visible difference is listed, and is either fixed or put to the owner as a question
- [ ] After that comparison, `#direction=s0`, `src/direction-s0/`, `src/look/direction-s0.ts` and the `Direction` option in `composeScene` are removed. The tests and checks stay green
- [ ] Performance (D16) on the owner's GPU: p50 and p95 within budget, p95 within 10% of the baseline. Draw calls are ≤ the v1 baseline. The software renderer still drops to the low tier
- [ ] AC-1 to AC-7 pass. check-meta 04 to 18 pass inside the layout candidate at 1440 and 1024
- [ ] The layout v2 review candidate is built with `--candidate` and marked not released and not approved. `--release` is never run. Layout v1 verifies byte-identical
- [ ] The report lists:
  - every `[designed]` state;
  - every ruling taken as recommended (R1 to R6);
  - every deviation from the frame;
  - every validation that could not be run.

  The open items are stated as questions the owner can answer
- [ ] No registry entry is marked approved

## Comments

**2026-12-07, owner:** approved as it stands, with every deviation and open question in `issues/40-report.md` accepted unchanged; promoted to layout v2 (`prototype/layout/versions/jarvis-layout.v2.html`). Closed.
