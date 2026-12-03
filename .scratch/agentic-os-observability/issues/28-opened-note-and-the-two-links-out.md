# 28: The opened note and the two links out

**What to build:** From the focus panel a partner opens the node's note in the centre, rendered by the Markdown Engine, follows its wikilinks inside Jarvis and comes back to the section. Two links lead out: one to the note in Obsidian, one to the framework map focused on the same thing. See the [Jarvis spec](../spec-jarvis.md), section "Moving from a star" and the `note` parameter under "Page state in the address", stories 44–53.

**Blocked by:** 27

**Status:** ready-for-agent

- [ ] "Open note" replaces the current section with the note from the Markdown Engine's note route: frontmatter as a key–value list, then the rendered body with the generated block and the free notes below it.
- [ ] A wikilink in the note opens the linked note in the same place and focuses it. A link to a heading scrolls to that heading.
- [ ] A back link above the note returns to the section. Opening a note pushes a history entry, so the browser's back button does the same.
- [ ] `note` is kept in the query string and reopens the note on reload. An unknown note id is dropped with a "not found" message.
- [ ] A note that fails its schema shows what is wrong, worded as lint words it, instead of a half-drawn note.
- [ ] "Open in Obsidian" is `obsidian://open?vault=<vault>&file=<vault path>`, with the vault name a setting and the path from the note route.
- [ ] "Show in framework map" opens the published map in a new tab, its address a setting, with `#tier=<id>`, `#cluster=<id>`, `#cluster=<cluster>&select=tool:<id>` or `#select=<id>&lens=need&need=<id>`. A free note has no map link.
- [ ] Nothing in the framework map changes.
- [ ] Playwright: the click path star → focus → "Open note" → a wikilink → back to the section; the note survives a reload; the map link carries the right fragment for each focusable kind and the Obsidian link the right vault path; all of it works from the keyboard. Alfa passes.
