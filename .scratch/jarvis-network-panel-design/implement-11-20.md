# Implementation prompt: Jarvis network panel tickets 11 to 20

You are the orchestrator for tickets 11 to 20 of the Galaxy Centre and Network Panel effort, in the roadmap repo at `/home/jozsef/Code/roadmap`. Implement them in dependency order. Tickets whose blockers are all done run in parallel, each in its own subagent.

Stop and report back at the first of these:
- the owner gate below;
- everything is complete;
- the rate limit stop rule fires.

Tickets 01 to 10 are resolved on the branch `jarvis-panel-01-10`. Their `## Comments` sections say what exists and how to run it. Read them before you write any brief.

## Read first

- The spec: `.scratch/jarvis-network-panel-design/spec.md`.
- The tickets: `.scratch/jarvis-network-panel-design/issues/11-*.md` to `20-*.md`.
- What exists:
  - the resolved tickets `01-*.md` to `10-*.md`, especially their comments;
  - `.scratch/jarvis-network-panel-design/prototype/README.md`, which has the commands, "Adding an asset" and the folder layout.
- The repo rules:
  - `CLAUDE.md`. Its graphify-first rule says to run `graphify query` before grepping or reading source. Put that rule in every subagent prompt. The graph does not index `.scratch/`, so a subagent may read those files directly after one query.
  - `docs/agents/issue-tracker.md`, `docs/agents/design-loop.md`, `GLOSSARY.md`, and ADR 0005 under `docs/adr/`.
- Prior art:
  - the obsidian asset in `framework-map/prototypes/obelisk-r3f/`;
  - the original Jarvis layout prototype and its build in `.scratch/agentic-os-observability/prototype/`. That folder is untracked, so it is not in a worktree. Subagents read it by absolute path.

## Hard rules

- **The original is frozen.** Never modify `jarvis-layout.prototype.html`, `jarvis-layout.original.html`, or the existing prototype's sources and build in `.scratch/agentic-os-observability/prototype/`, and add no files there. Check them against the recorded checksums before you start and again at the end:
  ```
  cd .scratch/agentic-os-observability/prototype && sha256sum -c --quiet ../../jarvis-network-panel-design/original-prototype.sha256
  ```
- **Where new code goes.** New code lives in `.scratch/jarvis-network-panel-design/prototype/`. The new Jarvis layout version (ticket 20) also lives in the effort folder, never in the original's folder.
- **Colours and imports.**
  - Colours are named only in the shared look (`src/look/`). A Node test fails on a colour literal anywhere else, including page CSS.
  - New palette keys go in both themes and in `PALETTE_GROUPS`.
  - Asset factories have no React and no DOM imports.
- **Tests.**
  - Tests check measured facts: the ready signal, scene-graph queries through the test hooks, boxes, console output, renderer.info. They never check pixels.
  - Under reduced motion the meta panel is at rest at once. After any state change, wait for a drawn frame (the `frame()` helper in `scripts/check-meta.mjs`) before reading the scene. That missing wait is what made `check:meta` flaky.
- **Approval.** Only the owner can set an asset to `approved`. Agents leave each asset at `in review`. To see real assets in the meta prototype before approval, use only the test-only build `node scripts/build-meta.mjs --approve <ids>`.
- **Branches and commits.**
  - Work on a new integration branch, `jarvis-panel-11-20`, cut from `jarvis-panel-01-10`.
  - Give each parallel subagent its own git worktree (`isolation: "worktree"`). Merge its branch into the integration branch once its ticket is done.
  - Commit as you go. Never push, never open a pull request, never touch `main`.
  - A hook blocks `git reset --hard`. A subagent whose worktree starts on another commit runs `git merge --ff-only jarvis-panel-11-20` instead.
- **The graph.** Subagents run `graphify update .` but never commit `graphify-out/`. You rebuild the graph once after the last merge of each wave and commit it on its own.

## Waves

These are the blocking edges among tickets 11 to 20. Tickets 01 to 10 are all done.

| Ticket | Blocked by (still open) |
|---|---|
| 11 liveness overlays (L6.6 to L6.8) | none |
| 12 need glyph and free note (L5.2, L5.5) | none |
| 13 L7 cross-references | none |
| 14 hover reticle and focus halo (L8.1, L8.2) | none |
| 15 HUD restyle of the DOM overlays | none |
| 16 live legend | 11, 12 |
| 17 L9 post effects and effects tiers | none |
| 18 L9 motion: reveal, flights, idle drift | none |
| 19 meta prototype composition pass | 11 to 18, and the owner's approval of every asset |
| 20 new Jarvis layout version | 19 |

That gives these waves:

| Wave | Tickets, in parallel | Starts when |
|---|---|---|
| A | 11, 12, 13, 14, 15, 17 | now |
| B | 16 (needs 11 and 12), 18 (held back for 17, see below) | its own blockers are merged |
| Owner gate | stop and report | 11 to 18 are resolved |
| C | 19 | the owner has approved every asset |
| D | 20 | 19 is resolved |

Ticket 18 has no open blocker, but it rewrites the reveal, flights and idle drift in `src/meta/panel.ts`. Ticket 17 adds the effect composer and tier switching in the same file. Start 18 once 17 is merged, so the two don't fight over `panel.ts`.

Start 16 as soon as 11 and 12 are merged. Don't wait for the rest of wave A.

### The owner gate

Ticket 19's first criterion is "every registry entry is approved and drawn by its approved version". Only the owner can approve, so agents cannot finish 19 alone. When 11 to 18 are resolved:

1. Build a preview of the whole composition with every built asset approved through the override: `node scripts/build-meta.mjs --approve <every built id>`. Capture it at the Jarvis region size in both themes and both tiers, into `captures/composition-preview/`.
2. List the composition problems you can see, such as clashes between layers, bloom balance and crowding. Write them as a `## Comments` entry on ticket 19, and leave its status as it is.
3. Stop and report, marked **WAITING ON THE OWNER**. List every asset still at `in review`, with the path to its captures.

Continue to wave C only if, when you reach the gate, every asset in `src/registry.ts` is already `approved` at its `version`. Otherwise the next session resumes from the gate once the owner has approved.

## Shared files: keep edits small and additive

Wave A runs six tickets at once, and they all touch the same few files. These rules come from the merges of tickets 01 to 10. Put them in every brief.

- **`src/registry.ts`:** add import lines under the layer's `// L<n>` heading, and add names under the same heading in `BUILT`.
- **`src/look/palette.ts`:** add keys under your own heading, in both themes and in `PALETTE_GROUPS`. Never rename or reorder.
- **`src/meta/compose.ts`:**
  - Edit only your own assets' lines in `COMPOSITION`, for example `props: (ctx) => ({...})`.
  - An entry whose real factory also draws other assets' looks lists them in `carries`. The tool star already carries L6.1, L6.3, L6.4 and L6.5.
  - Ticket 11 decides how L6.6 to L6.8 are drawn, and adds a Node test either way:
    - by the star's shader: add them to L5.1's `carries`;
    - by their own instanced meshes: give them their own lines.
- **`src/meta/compose.test.ts`, line 42:** this test uses L6.6 as its example of an unbuilt asset. Ticket 11 builds L6.6, so it must move that example to an asset that is still unbuilt.
- **`src/meta/hook.ts` (the `window.metaPanel` hook):**
  - Don't add new members for what an asset reports about itself. Expose it as `group.userData.probe()` and read it with the existing `metaPanel.probe(code)`.
  - The older `assetState`, `formOf` and `lit` members do the same job. Leave them alone; don't add another.
  - If a new member is truly needed, add it at the end of the hook object under a `// ticket NN` comment. Two tickets adding members at the same spot caused the 01 to 10 merge conflicts.
- **`src/meta/panel.ts`, `overlays.ts`, `context.ts`, `standins.ts`:**
  - Ticket 15 owns `overlays.ts` and the meta CSS.
  - Ticket 17 owns the renderer and composer in `panel.ts`.
  - Ticket 18 owns the reveal, flights and idle drift in `panel.ts`.
  - Every other ticket touches these files only if it cannot avoid it, keeps the change to a few lines, and says so.
- **Off limits to subagents:** `package.json` scripts, `README.md`, `scripts/check.mjs` and `scripts/check-meta.mjs`. A ticket's meta checks go in its own `scripts/check-meta-<ticket>.mjs`.
  - One exception: ticket 15 restyles elements that `check-meta.mjs` looks up, and ticket 17 adds the frame-time check. Either may change `check-meta.mjs` where its ticket requires it, keeping the change small.
- **The test-only build file:** `scripts/check-meta.mjs` and every `check-meta-*.mjs` write `dist/meta.approve-test.html`. Never run two of them at once in the same checkout. On the integration branch, run them one after another.

## Each subagent's brief

Give each subagent:

1. **What to read.** Its ticket file path and the spec path, with the instruction to read both in full. Also the README, and the comments of the resolved tickets it builds on: 11 reads 10; 13, 14 and 16 read 04 and 10; 17 reads 01 and 03.
2. **The rules.** The graphify-first rule, the hard rules, and the shared-file rules above.
3. **What already exists.** Take this from the ticket comments and earlier subagents' reports, not from guesses:
   - the asset contract (`src/contract.ts`), `defineAsset` (`src/asset-meta.ts`) and the registry;
   - the shared look and its textures. Clone a shared texture before use and dispose only the clone: disposing the shared one breaks the dispose check.
   - the layout maths (`src/layout/index.ts`);
   - the meta context, the composition list and the stand-ins;
   - both test hooks, `window.assetPage` and `window.metaPanel`;
   - the commands: `npm run build:asset <id>`, `npm run check <id>`, `npm run capture <id>`, `npm run build:meta`, `npm run check:meta`, and `node scripts/build-meta.mjs --approve <ids>`.
4. **Ticket-specific notes.**
   - **11:**
     - Active, idle and attention go only on implemented standing tools (status 1).
     - The meta stand-ins already gate on `status === 1`. Prove it across the whole mock dataset through the hook.
   - **15:**
     - The colour-literal test covers CSS, so HUD colours come from palette keys through the CSS custom properties that `src/meta/theme.ts` sets.
     - Every existing overlay stays and keeps working.
   - **16:**
     - All legend icons come from one shared offscreen render, never a renderer per icon.
     - Hover highlights the matching elements, a click isolates them, and Escape clears the isolation.
     - Each of the 5 kinds and 8 statuses maps to a present registered asset.
   - **17:**
     - Bloom is selective: it applies only to the bloom layer (`look.layers.bloom`, layer 11). Make it selective in the meta prototype and in the shared asset preview page (`src/asset-pages/AssetPage.tsx`). That page currently blooms the whole scene, which whites out faint lines in the light theme.
     - Recapture the light-theme captures once bloom is selective: at least `l3-orbit-halos` and `l3-centre-boundary`.
     - The low tier switches every asset to its low variant. Ticket 05 already reads `#tier=low` in `panel.ts`, so take that over.
     - Add the frame-time budget check at the Jarvis region size, on both tiers.
   - **18:**
     - The reveal, flights and idle drift each have a reduced-motion variant: instant, a jump cut, and off.
     - Idle drift stops on any input.
   - **19:**
     - Follow the owner gate above.
     - Fixes go back through each asset's registry status (`changes requested`, then a new `version`), never through a silent edit to an approved asset.
   - **20:**
     - The new version gets its own build script in the effort folder. Reuse the original's approach: Rolldown, three aliased, one IIFE galaxy module, fonts and mock inlined.
     - It reads the original's `src/` and `vendor/` by path and writes nothing there.
     - Number the version (v1), and record beside the build how to make v2.
     - Run the meta checks inside the full layout at 1440 px and 1024 px.
5. **Its definition of done.**
   - Every acceptance criterion in the ticket is met.
   - All of these pass: `npm run typecheck`, `npm test`, `npm run build`, `npm run check <id>` for each of its assets, `npm run check:meta`, and its own `check-meta-<ticket>.mjs`.
   - Captures are saved and committed.
   - Its work is committed on its worktree branch.
6. **What it reports back.**
   - What it built, and the commands that verify it.
   - Every edit it made to a shared file.
   - The commit hashes and its branch.
   - Any criterion it could not meet, with the reason.
   - Anything it built that the spec did not ask for.

## Merging and closing a ticket

Merge one branch at a time into `jarvis-panel-11-20` with `git merge --no-ff`. After each merge:

1. Resolve conflicts yourself. When two tickets each added a member or line at the same spot, keep both.
2. Check that nothing ended up duplicated. Git can merge two same-named members cleanly, and only the typecheck catches it.
3. Run `npm run typecheck` and `npm test`.
4. Run the merged ticket's asset checks, `npm run check:meta`, and every `check-meta-*.mjs` on the branch, one at a time.

When a check fails only sometimes, find which part fails before you call it a flake: make its verdict print what it measured, then rerun it in a loop.

Once a ticket's checks pass on the integration branch:

- Append a `## Comments` entry to the ticket file. Cover:
  - what was built, and how to run its prototype and checks;
  - which assets wait for the owner's approval, with their capture paths;
  - any shared-file edits;
  - any unrequested behaviour the owner should rule on.
- Set `Status: resolved` and tick its checkboxes.

If a criterion can't be met, leave the status as it is, explain why in the comment, and carry on with the tickets that don't depend on it.

## At the end

1. Run the full suite on the integration branch, one command at a time:
   - `npm run build`;
   - `npm run check`, which checks every built asset;
   - `npm run direction-sheet`;
   - every `check-meta-*.mjs`;
   - `npm run check:meta`;
   - if ticket 20 is done, its layout checks.
2. Check the original prototype's checksums.
3. Rebuild the graph and commit it.
4. Run the `code-review` skill with `jarvis-panel-01-10` as the fixed point. Fix the real defects, commit the fixes on top, and list the judgement calls for the owner.

## Rate limit stop rule

Watch your usage throughout. Stop at the first of these:

- the reported rate-limit or usage level reaches 95% or more;
- a usage-limit warning appears;
- a subagent fails because of the rate limit.

Then:

1. Stop starting new subagents.
2. Let running subagents finish or stop them cleanly, and commit any finished work.
3. Report back using the format below, marked **PAUSED AT RATE LIMIT**, with the exact point to resume from.

## Report back

End with this report when you reach the owner gate, when all ten are done, or on a rate-limit pause:

- **State:** COMPLETE, WAITING ON THE OWNER, or PAUSED AT RATE LIMIT.
- **Branch:** the integration branch and its head commit.
- **Per ticket (11 to 20):** resolved, in progress, or not started. For each resolved ticket, how to open its prototype and run its checks.
- **Waiting on the owner:** every asset at `in review`, with the path to its captures, and the composition preview if it was made.
- **Decisions for the owner:** unrequested behaviour and spec deviations found by subagents or the code review.
- **Unmet criteria and open problems:** with reasons.
- **Original prototype check:** confirm the checksums are unchanged.
- **Resume from:** the next tickets on the frontier, or the owner gate.
