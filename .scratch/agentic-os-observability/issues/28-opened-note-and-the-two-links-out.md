# 28: The opened note and the two links out

**What to build:** From the focus panel a partner opens the node's note in the centre, rendered by the Markdown Engine, follows its wikilinks inside Jarvis and comes back to the section. Two links lead out: one to the note in Obsidian, one to the framework map focused on the same thing. See the [Jarvis spec](../spec-jarvis.md), section "Moving from a star" and the `note` parameter under "Page state in the address", stories 44–53.

**Blocked by:** 27

**Status:** done

- [x] "Open note" replaces the current section with the note from the Markdown Engine's note route: frontmatter as a key–value list, then the rendered body with the generated block and the free notes below it.
- [x] A wikilink in the note opens the linked note in the same place and focuses it. A link to a heading scrolls to that heading.
- [x] A back link above the note returns to the section. Opening a note pushes a history entry, so the browser's back button does the same.
- [x] `note` is kept in the query string and reopens the note on reload. An unknown note id is dropped with a "not found" message.
- [x] A note that fails its schema shows what is wrong, worded as lint words it, instead of a half-drawn note.
- [x] "Open in Obsidian" is `obsidian://open?vault=<vault>&file=<vault path>`, with the vault name a setting and the path from the note route.
- [x] "Show in framework map" opens the published map in a new tab, its address a setting, with `#tier=<id>`, `#cluster=<id>`, `#cluster=<cluster>&select=tool:<id>` or `#select=<id>&lens=need&need=<id>`. A free note has no map link.
- [x] Nothing in the framework map changes.
- [x] Playwright: the click path star → focus → "Open note" → a wikilink → back to the section; the note survives a reload; the map link carries the right fragment for each focusable kind and the Obsidian link the right vault path; all of it works from the keyboard. Alfa passes.

## Comments

**2026-12-03, built by an agent.** On branch `ticket-28` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-t28`), not merged into `main` and not pushed. It was built alongside ticket 27, in two parts:

- `78778c1`: the part that needs nothing from 27. That is the note view, the two link builders and the settings.
- `b60d1e9`: merges `ticket-27` and wires the note into its page state and focus panel.
- `601afd1`: the review fixes.
- `8c53db0`: merges ticket 27's review fixes.

`npm run typecheck` passes, and so does `npx vitest run` (1496 passed, 4 skipped). Playwright passes 48 of 48, checked again by the coordinator. The vault lint is unchanged: 0 errors, 1 finding, 162 to do. `ticket-28` contains `ticket-27`, so merging 28 brings 27, 26, 25 and 24 with it.

Where things are, all in `components/g/jarvis/`:

- **`NoteView.tsx`:** the opened note. It shows the frontmatter as a list, then the body. It also holds the back link, "Open in Obsidian", wikilinks and links to a heading, lint's wording for a failing note, and "not found".
- **`FocusActions.tsx`:** "Open note" and "Show in framework map", in the focus panel's `actions` slot.
- **`links.ts`:** builds both links. The map fragment for each kind is `NODE_KIND_MAP_FRAGMENT`, beside the kind registry in `engine/graph/registry.ts`.
- **`settings.ts`:** reads `AGENTIC_OS_OBSIDIAN_VAULT` (default `vault`) and `AGENTIC_OS_FRAMEWORK_MAP_URL` on the server for each request, so a change needs a restart and not a rebuild. It throws if read in the browser.
- **`page-state.ts`:** `note` is one more entry in its parameters.
- **Tests:** `tests/browser/jarvis-note.spec.ts`, `tests/jarvis-links.test.ts`, and a note-route test showing that raw HTML and `javascript:` or `data:` links never come back in `html`.

What the boxes do not say, and how I read them:

- **Opening a note also focuses it.** A section tab closes the note.
- **A wikilink to a note the vault lacks** keeps the current note open and says the linked note was not found.
- **A wikilink or address that uses other capitals** opens the note under the note's own id.
- **A link to a heading** carries the heading in the address fragment. A new tab, a reload and back or forward keep it.
- **When the note closes,** keyboard focus returns to "Open note", or to the centre if that button is not there.
- **A note that cannot be read for another reason** shows "could not be read".
- **The map's ids are encoded.** The `tool:` prefix stays literal, and the map reads the fragment back with `URLSearchParams`.
- **Nothing in the framework map changes.** The four fragments match what `framework-map/src/state.ts` reads.

Open points for the owner:

1. **Confirm the map's address.** The default `https://jozsefkiss90.github.io/roadmap/framework-map.html` was inferred from the roadmap's GitHub Pages publish script.
2. **`NoteView.tsx` and `FocusActions.tsx` are outside the strict type check,** because they import copied kit parts.
