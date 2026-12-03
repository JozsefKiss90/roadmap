# 08: Jarvis static layout

Type: prototype
Status: resolved
Blocked by: 03, 04, 07, 09
Map: [Agentic OS observability increment](../map.md)

## Question

How should Jarvis be laid out, given the Jarvis references' panel arrangement, the Knowledge Visualizer as its main panel, and the Usage, skills catalogue and brain observatory panels taken from FounderOS?

Make a static, minimal-design prototype with mock data to react to: where each panel sits, how the galaxy view, the status ladder and the tool matrix appear together, and how a partner moves from a star to its vault note and to its place in the framework map.

The ground is settled in [ticket 09](09-tool-discovery-and-the-ground-for-jarvis.md): the form of the prototype, its seven regions, its mock data and the two ways out from a star.

## Answer

Settled on 2026-12-03 by reacting to the prototype. The prototype is kept, unmerged, on branch `prototype/08-jarvis-static-layout` (commit `fdf8d89`). Open `.scratch/agentic-os-observability/prototype/jarvis-layout.prototype.html` from that branch to see it.

### Layout: variant A, the reference grid

Jarvis takes ticket 09's region table as written:

| Region | Place |
|---|---|
| Top strip | full width: catalogued, implemented, retired, in attention, lint (errors · findings · to do), uncovered needs, unlinked tools |
| Section tabs | full width, under the strip: Network, Matrix, Timeline, Ranking, Stack findings |
| Upper left | focus panel, about 300 px |
| Centre, largest | the current section, or an opened note in its place |
| Upper right | stack findings, top five, about 300 px, with a link to the full section |
| Lower row | Usage, skills catalogue, brain observatory, side by side under the three columns |
| Bottom card row | the eight tiers, T0 to T7 left to right, each with its counts and an attention mark |

- At 1440 px the page scrolls a little: the lower row and the tier cards sit below the first screen.
- The narrower layout, down to 1024 px, has two columns. Focus and stack findings stack on the left beside the centre. The lower row keeps Usage and the skills catalogue; where the brain observatory goes at this width is left to the design loop.
- Rejected: B, the one-screen cockpit with a tier ladder and a tabbed drawer, and C, the long scroll with the centre filling the first screen and focus as a floating card.

### Catalogued stars are dimmed, not hidden

- In the Network section every tool is drawn. A catalogued tool is a small, faint star; implemented, retired and attention are drawn over it.
- On day one the galaxy therefore shows the whole catalogue, not an empty radial with 33 needs.
- This settles the view choice ticket 07 left open. The marks used in the prototype (filled for implemented, a ring for active, a dashed ring for attention, a cross for retired, a hollow or filled diamond for an uncovered or covered need) are placeholders; the shapes and colours belong to the direction stage.

### Moving from a star, as prototyped

- A click on a star, a need, a cluster mark, a tier card or a finding fills the focus panel: kind, status, the three state readings (status, active, health), "Open note" and "Show in framework map".
- "Open note" replaces the current section in the centre with the rendered note: frontmatter, the generated block, and the free notes below it. Wikilinks in it open the linked note in the same place. The note header has "Open in Obsidian" (`obsidian://open?vault=vault&file=…`), and a back link returns to the section.
- "Show in framework map" opens the map in a new tab through its fragment: `#tier=T3`, `#cluster=4A`, or `#cluster=<home>&select=<id>` for a tool or a need.

### Left to later

- The Jarvis half of the spec, which waited on this ticket. Written as [spec-jarvis.md](../spec-jarvis.md) on 2026-12-03. It corrects the map fragments above to the forms the map writes: `#cluster=<cluster>&select=tool:<id>` for a tool and `#select=<id>&lens=need&need=<id>` for a need.
- The direction stage in the Agentic OS repo: the look, the kind colours and shapes, and the brain observatory's place at 1024 px.

## Comments

**2026-12-03, prototype built.** `prototype/jarvis-layout.prototype.html` (open by double-clicking), with its mock slice written by `prototype/make-mock.py`. Both are committed on branch `prototype/08-jarvis-static-layout` only. It shows three layouts of the seven regions of ticket 09, switched with `?variant=` or the black bar at the bottom of the page:

- **A, Reference grid:** ticket 09's table as written.
- **B, Cockpit, one screen:** the tiers as a vertical ladder on the left (T7 at the top), focus and findings stacked on the right, and Usage, skills catalogue and brain observatory as tabs in one drawer.
- **C, Long scroll, centre first:** the centre fills the first screen. The tabs and tier cards sit on top of it, and focus is a floating card that appears only when something is focused. Findings and the three FounderOS panels are below the fold.

The bar also has two switches:

- `state=mock|day1`: the mock later state (39 implemented across five tiers, 3 in attention, 2 retired, 10 needs covered) or the true first day.
- `cat=dim|hide`: how catalogued stars are drawn. This is the question ticket 07 left to this ticket.

Catalogue facts and the metrics are real. Status, the live readings, Usage, skills and brain are mock.

Verdict: A, with catalogued stars dimmed. See the answer above.
