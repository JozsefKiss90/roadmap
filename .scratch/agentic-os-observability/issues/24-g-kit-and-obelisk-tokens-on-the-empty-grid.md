# 24: The G kit and the Obelisk tokens on the empty reference grid

**What to build:** Jarvis's root page in the Agentic OS repo shows the seven regions of the reference grid, empty, built from the G kit alone and wearing the Obelisk tokens. This proves the kit carries the layout before any section is built on it, and sets up the browser checks every later page ticket extends. See the [Jarvis spec](../spec-jarvis.md), sections "Ground", "What is copied from FounderOS" (the G kit row), "Layout" and "Testing Decisions" (seam 2), stories 10, 64–67 and 70.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The G kit is copied from FounderOS (commit e26392c) with the CSS it needs cut from the global stylesheet, the Tailwind config, the Geist fonts, the palette and appearance code and the number formatter. Each copied file keeps the MIT notice, and the repo's licence notices name FounderOS.
- [x] The kit's CSS applies under `data-ui="glados"` on `<html>`, which Jarvis sets.
- [x] The kit's palette slots are mapped to Obelisk tokens in one place. The repo holds a copy of the tokens, and a check fails when it differs from the roadmap repo's `DESIGN.md`.
- [x] The root page lays out the seven regions at 1440 px as the spec's layout table says: top strip, section tabs, focus panel (about 300 px), centre, stack findings (about 300 px), the lower row of three panels, and the eight tier cards. Each region is empty but labelled.
- [x] Nothing on the page imports a component from outside the G kit, and the page has no three.js.
- [x] Playwright runs against the running app with a fixture vault. It checks that the seven regions are present and placed as the table says, and that every control is reachable by keyboard with focus visible.
- [x] Siteimprove Alfa runs under Playwright and passes on the page.
- [x] The existing note and summary routes and the engine's tests still pass.

## Comments

**2026-12-03, built by an agent.** Three commits on branch `ticket-24` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-t24`): `3c992a5` (the G kit copy, the notices, the dependencies), `84f9d19` (the token copy, its check and the palette) and `564c950` (the page and the browser checks). Not merged into `main` and not pushed. `npm run typecheck` passes. The full `npx vitest run` passes with 1443 tests and 4 skipped: the 3 corpus tests, plus the DESIGN.md comparison, which `npm test` skips (see below). On `main` the count was 1427 passed and 3 skipped. `npm run check-tokens` passes 5 of 5 against `../roadmap/DESIGN.md`, and `npm run test:browser` passes 4 of 4. All eight boxes are met, and a test checks each one. The existing route and engine tests are unchanged and pass.

Where things are:

- **The kit.** The kit's files are `components/g/` (41 files), `components/ui/Toast.tsx` and `use-dialog.ts`, and the 13 lib helpers of the audit plus `lib/use-palette.ts` (57 files, kept byte for byte as copied, each under a header that names FounderOS, `e26392c`, its path and the MIT licence). The CSS it needs is `app/g-kit.css` (globals.css lines 8880–9873: the G0 tokens, the 1d kit recipes and the kit's data viz) and `app/g-kit-base.css` (`--ease`, the page ground, `.font-mono`). The rest is `tailwind.config.ts` (with `content` set to this repo), `app/fonts/Geist[wght].ttf` and `GeistMono[wght].ttf`, and `THIRD-PARTY-NOTICES.md` (FounderOS's MIT text, and the OFL for Geist). `lucide-react` is pinned to FounderOS's 0.441.0.
- `app/layout.tsx` sets `data-ui="glados"`, `data-accent="obelisk"` and `data-mode="dark"` on `<html>`, loads the fonts and puts the palette's CSS in the head.
- **The tokens.** `design/obelisk-tokens.json` holds the front matter of `DESIGN.md`, all of it, with the roadmap commit it came from (`4ac66c0`). `design/obelisk-tokens.ts` holds `tokenDifferences`. `design/obelisk-palette.ts` is the one mapping from kit slot to token.
- `app/page.tsx` and `app/jarvis.css` hold the grid. It is variant A's grid: columns of 300 px, the rest and 300 px, and rows of auto, auto, 640, 230 and auto.
- Tests:
  - `tests/obelisk-tokens.test.ts` and `tests/obelisk-palette.test.ts`;
  - `tests/jarvis-imports.test.ts`, the import rule and no three.js;
  - `tests/founderos-notice.test.ts`, which checks every copied file's header and the notices;
  - `tests/browser/jarvis-grid.spec.ts`, with `playwright.config.ts` and `tests/browser/serve-fixture.ts`, which builds a fixture snapshot, runs `generate` into a temp folder and starts `next start` on it.
- The README has a Jarvis section and the new scripts.

What the boxes do not say, and how I read them:

- **The check against `DESIGN.md`.** The roadmap repo is not in this repo's checkout or in CI, so the check runs only when `AGENTIC_OS_DESIGN_MD` names the file. `npm run check-tokens` sets it to `../roadmap/DESIGN.md` by default and fails on any difference, naming each token. Under plain `npm test` the comparison is skipped, and its test title says so and why. The unit tests of the comparison always run. It reads the working file, not the checkout's HEAD as `lint --roadmap` does. The whole front matter is compared, the components included, and the prose is not.
- **"The kit's palette slots".** These are the slots that have a value of their own: colour, shape and type size. Spacing, motion and weight stay as the kit has them. A test reads `app/g-kit.css` and fails if a slot is left unmapped. The mapping also sets three slots outside `--g-*` that the kit reads (`--gl-r-well`, `--solid-bg`, `--launcher-clear`). Where the Obelisk has no token, the mapping gives a value with a reason: no shadows and no ground gradient (flat panels), a scrim, and no launcher gutter. Corners are 0. Focus (`--g-ring`) is Signal Mint, as `DESIGN.md` says. Type sizes are the Obelisk sizes in rem, the same size at the default root size, because Alfa's SIA-R74 wants relative units.
- **The kit's palette scope.** `data-accent="obelisk"` gives the palette a selector that outranks every palette the kit ships, so none of the kit's CSS had to change.
- **Type checking.** The copied kit was written without `noUncheckedIndexedAccess` and fails it 101 times. I kept the copies as copied and split the check instead: `tsconfig.json` (which Next uses) turns the flag off, and `tsconfig.strict.json` turns it back on for `engine/`, `tests/`, `app/api/` and `design/`. `npm run typecheck` runs both, and CI already runs that script. So `npx tsc --noEmit` alone no longer applies the flag to the engine.
- **"Empty but labelled".** Each region is a landmark named by a visible heading: an `h1` "Jarvis" in the top strip, `h2` for the others and `h3` for T0 to T7. Each also holds a kit `GEmpty` that reads "Not built yet". The section tabs are a `nav`. The lower row is three regions in a row that keeps the three columns above it.
- **"Every control".** The page had no control, so the keyboard check would have proved nothing. Alfa's SIA-R87 also asks for a skip link as the first control, so the page has one, hidden until it is focused. The check presses Tab until focus leaves the page or repeats. Each element it reaches must show an outline or a ring, and the set it reaches must equal every focusable element in the DOM. Later tickets' controls are covered without a new test.
- **Alfa runs the full rule set**, AAA and best practice included, and nothing fails. It first found three things, which I fixed rather than filtering rules out: paragraphs under 1.5 line height, headings with nothing under them, and no skip link. It then found two more: a muted caption under 7:1 (I removed the caption) and font sizes in px.
- **The fixture vault** is the engine's own test fixture: `makeRepo` plus `generate`. The page reads nothing from it yet. It is in place for the tickets that do.
- 1024 px is not checked. That is ticket 38.

Open points for the owner:

1. **Alfa cannot read CSS `@container` rules.** `@siteimprove/alfa-dom` 0.120.0, the latest, throws on a `CSSContainerRule` and then drops the whole stylesheet. Alfa had first passed the page against default black on white. The test deletes the kit's six container rules from the live page before Alfa reads it (none applies to this page at 1440 px). It checks that it found exactly those six, and that Alfa read more than 100 rules. When the three-column `GPage` layout or a narrow container is used, this needs a look. It may be worth reporting upstream.
2. **The chart colours are placeholders.** The series colours 1 to 6 and categorical colours 7 to 11 are mapped to Obelisk tokens, including the decision-class mark colours, until the direction stage chooses them. ADR 0005 forbids those colours only for the node kinds, but the direction stage should replace them.
3. **AAA contrast for muted text.** Obelisk `muted` on `plate-top` is about 6:1, which passes AA but not Alfa's SIA-R66 (7:1). The page has no muted text now. The first panel with muted text will fail Alfa unless the direction stage settles it or the audit is narrowed to A and AA.
4. **CI does not run the browser checks.** It would need `npx playwright install --with-deps chromium` and `npm run test:browser`. I left `.github/workflows/ci.yml` alone.
5. **The type-check split** (see above) is a choice you may want to change. The other way is to edit the 57 copied files to satisfy the flag, which costs the "drops back into FounderOS without rework" property.
6. **Tier cards inside the Tiers panel** are the same `plate-top` as the panel, so they do not stand apart. That is a look question for the design loop.


**2026-12-03, review fixes.** Two commits on top of `564c950` on branch `ticket-24`: `6bb0224` (the checks, the token commands, the dependencies, the Tailwind config) and `960e90e` (the browser checks, the test rules and the page). Still not merged and not pushed. Results:

- `npm run typecheck` passes.
- `npx vitest run`: 1458 passed and 4 skipped (the 3 corpus tests and the `DESIGN.md` comparison).
- `npm run check-tokens` reports that the copy matches `../roadmap/DESIGN.md`.
- `npm run test:browser`: 5 of 5 pass.

What changed:

- **Type checking.** The pre-commit hook now runs `npm run typecheck`, which checks both projects, before lint. CI already ran it. A test checks the hook, CI and the script. The README says that plain `tsc`, `next build` and the editor do not apply `noUncheckedIndexedAccess`. It also says that `app/page.tsx` and `app/layout.tsx` are not checked strictly because they import the kit.
- **CI** installs Chromium with its dependencies and runs `npm run test:browser`, so accessibility is checked by the build (story 65).
- **The token copy is taken and checked by engine commands** in `engine/commands/tokens.ts`.
  - `npm run sync-tokens -- --from ../roadmap/DESIGN.md` takes a new copy. It refuses a file outside a git checkout, with uncommitted changes, or with no front matter. It records the commit that last changed `DESIGN.md`, and changes nothing when the copy is current.
  - `npm run check-tokens` (`check-tokens --design <path>`) names each token that differs, ends with the `sync-tokens` line to run, and exits 1.
  - The comparison now uses the engine's front-matter reader (`parseNote`), which allows spaces after `---`.
  - The reads are in `engine/read/design-tokens.ts`, because the engine's read-module rule requires it.
  - `design/obelisk-tokens.ts` now only holds the copy, and a test walks the page's module graph to check that `yaml` is not in it.
  - The copy was taken again with `sync-tokens`. Its `source` is now `{ file, part, roadmapCommit }`, and its tokens are unchanged.
  - Plain `npm test` still skips the comparison unless `AGENTIC_OS_DESIGN_MD` names a file.
- **Dependencies.** `playwright`, `@siteimprove/alfa-dom` and `@siteimprove/alfa-web` are no longer direct dependencies. They are installed as `alfa-playwright`'s peers, at 1.65.2 and 0.120.0 in the lockfile.
- **The Tailwind config** no longer has the `os.*` colours, which read Console variables that were cut with the global stylesheet. Its header records this, and `content`, as adaptations of the copy. A test checks that every variable the config reads is set somewhere or has a fallback.
- **Tests.**
  - A new browser test checks the scroll at 1440 by 900. Read literally, "sit below the first screen" does not hold today: the lower row starts about 860 px down. I read it as "does not fit on the first screen". So the test checks four things: the page scrolls less than 1.75 screens, the three columns end on the first screen, each lower-row panel ends below it, and the tier cards start below it. If the owner means the whole lower row below the fold, the 640 px centre row has to grow.
  - The fixture server starts `node_modules/.bin/next` directly, and the port is freed after a run.
  - The import rule compares against `app/api/` with the separator, reads `import()`, `require(` and `export … from`, and matches only `three` and `@react-three/*`.
  - The notice walk is recursive.
- **Page and palette.**
  - One `Panel` builds every region (the strip, the tabs inside their `nav`, the tier cards), and the unused `level` parameter is gone.
  - `--jarvis-columns` holds the three columns once, for the grid and the lower row.
  - `GLADOS_UI`, `OBELISK_ACCENT` and `OBELISK_MODE` are each defined once. The layout and the palette selector use them, and the selector is now `:root[data-ui='glados'][data-accent='obelisk'][data-mode='dark']`.
  - `OBELISK_PALETTE` is keyed by a `KitSlot` union, so a misspelt slot fails type checking. A test also checks that every slot it sets is one the kit declares or reads.

Two corrections to the comment above:

- **The copy has 57 files, not the spec's 56.** I added `lib/use-palette.ts` as the "palette and appearance code" the box names. The audit counts it separately from the 56-file kit.
- **Seam 2 runs at 1440 px only** until ticket 38 adds the 1024 px layout and its checks.
