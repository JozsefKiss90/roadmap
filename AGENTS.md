# Agent rules (OpenCode, local models)

Context is small and slow here. Read little, read precisely.

## Finding things
- Run `graphify query "<question>"` before any grep or file read. Then read only the located lines: `sed -n 120,180p <file>`. Never read a file over 200 lines whole.
- Library APIs (three.js, R3F, Vite, Playwright): look them up, don't guess.

## Running things
- Every build, test, check or capture runs through `scripts/q <label> -- <command>`. It prints ≤ 40 lines and keeps the full log in `.scratch/.logs/`. Read that log only by line range.

## Work
- One ticket per session. Start from the ticket's brief (`issues/NN.brief.md`), not the spec. Use the `ticket-session` skill.
- Issues live in `.scratch/<effort>/issues/NN-*.md`. Append results under `## Comments`. See `docs/agents/issue-tracker.md`.
- Jarvis network panel code lives in `.scratch/jarvis-network-panel-design/prototype/`. Commands are in its `README.md`.

## Hard rules for Jarvis
- The original is frozen: never edit `.scratch/agentic-os-observability/prototype/` or the `jarvis-layout.*.html` files. Check `original-prototype.sha256` before and after.
- Colours are named only in `src/look/`. New palette keys go in both themes and in `PALETTE_GROUPS`.
- Asset factories import no React and no DOM.
- Tests check measured facts (ready signal, scene queries, boxes, console, renderer.info), never pixels. After a state change, wait for a drawn frame before reading the scene.
- Only the owner sets an asset to `approved`.
- Edit sources, never the built root HTML files.

## Git
- Commit on the current branch as you go. Never push, never touch `main`, never commit `graphify-out/`. Run `graphify update .` after code changes.

## Cloud model
- Repo code may go to the cloud model. Nothing from `~/AI/`, `~/.config/`, keys or `.env` files may.
