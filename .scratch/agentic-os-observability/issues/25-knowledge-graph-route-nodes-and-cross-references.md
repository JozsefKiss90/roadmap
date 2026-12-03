# 25: The knowledge-graph route: nodes and cross-references

**What to build:** A read-only GET route returns the Knowledge Visualizer's graph of the catalogue: every tier, cluster, tool, need and free note, every cross-reference between them with its evidence, and the relations between clusters and between tiers. It is built in memory through the Markdown Engine's read module. See the [Jarvis spec](../spec-jarvis.md), sections "Knowledge Visualizer graph" and "Read-only routes", stories 5, 68 and 69.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The route returns the five node kinds with the fields of the spec's node table. Ids are bare matrix ids, or the file name for a free note.
- [x] Membership in a cluster or a tier is a field on the node, never an edge.
- [x] The six cross-reference kinds (`serves`, `overlaps`, `implements`, `home`, `replaces`, `link`) are read from the snapshot and the vault, with direction stored and an evidence string naming the column or note each came from. `serves` carries best fit and `overlaps` its group name.
- [x] A wikilink inside a generated block makes no edge. One outside it makes a `link` edge.
- [x] The relation between two clusters is returned per kind, and the relation between two tiers as the same sum one level up. Neither is stored.
- [x] The route returns the count of unlinked tools (tools with no cross-reference).
- [x] The graph reads no database and no file times, and is cached with the read module's key: the snapshot's matrix commit plus the vault's file count and newest modification time.
- [x] The node and edge shapes are one zod schema beside the note schemas, add-only, and exported as JSON Schema with them.
- [x] One registry holds every node and edge kind: label, colour slot, shape, hint, draw order and whether it enters the metrics. Colour and shape values are placeholders until ticket 37.
- [x] Route tests call the handler directly against a fixture snapshot and vault: every node kind and edge kind with its evidence, membership as fields, the generated-block rule, and the relations. A test compares the fixture folders before and after to show the route writes nothing.

## Comments

**2026-12-03, built by an agent.** One commit on branch `ticket-25` of the Agentic OS repo (worktree `/home/jozsef/Code/agentic-os-t25`), `5c95caa`, not merged into `main` and not pushed. `npx tsc --noEmit` and the full `npx vitest run` pass (1442 tests, 3 corpus tests skipped). `npm run lint` is unchanged: 0 errors, 1 finding (the `agent-reach-2` alias), 162 to do. All ten boxes are met, and a test checks each one. On the committed snapshot and vault the route returns 8 tiers, 57 clusters, 33 needs and 842 tools; 333 `serves`, 70 `overlaps`, 59 `implements` and 33 `home` edges; 88 cluster relations, 24 tier relations and 490 unlinked tools.

Where things are:

- `app/api/graph/route.ts`: `GET /api/graph`, a thin wrapper, as the note and summary routes are. The spec names no path, so `/api/graph`.
- `engine/routes/graph.ts`: the answer, cached with `cachedOnVault('graph', …)`, the read module's key. A refusal is not kept.
- `engine/graph/build.ts`: the builder. It reads the matrix and the vault only through `engine/read/`, and wikilinks through `readWikilinks`, so it resolves links as lint does.
- `engine/graph/registry.ts`: the one registry of node and edge kinds. Colour slots and shapes are marked as placeholders until ticket 37.
- `engine/schema/graph.ts`: the node and edge zod schemas (discriminated on `kind`), the relation and the whole answer. Exported as `engine/schema/json/knowledge-graph.schema.json` by `export-schemas`.
- `engine/read/matrix.ts`: add-only fields the graph needs: a tier's `description`, a cluster's `stream` and `usedBy`, a tool's `implementsClusters`.
- Tests: `tests/graph-route.test.ts` (14 tests: the node kinds with their fields, membership as fields, all six edge kinds with evidence, the generated-block rule, the relations, the unlinked count, the day-one fixture, the schema, a refused snapshot, the cache, days from `moved_on` and not file times, the folders compared before and after, the registry, the committed vault). The export test and the matrix read test gained the new file and fields. README: "The read-only routes" and "JSON Schema".

What the boxes do not say, and how I read them:

- **`replaces` direction.** From the tool named in `replaced_by` to the tool whose note names it: when beta's note says `replaced_by: gamma`, the edge is gamma → beta. The evidence is `tools/beta.md: replaced_by`.
- **`overlaps`.** One edge per pair in a group, from the earlier member to the later, in the group's order. Two tools that share two groups get two edges, one per group.
- **`link`.** Any note's wikilinks count, not only free notes': a link written outside the block of a tool note is a `link` too. One edge per pair of notes, however many times the link is written. A link to the note itself, to the index, to the move log or to nothing makes no edge. A generated note whose block cannot be found gives no `link` edges, so a link the generator wrote is never counted (lint reports the note).
- **Evidence strings** are `tool-matrix.csv: Needs of <id>`, `tool-matrix.csv: Implements cluster of <id>`, `overlaps.json: group <name>`, `needs.json: home_cluster of <id>`, `<note path>: replaced_by` and the linking note's path.
- **`best_fit` on `serves`** is the tool's `Best fit` cell, since the matrix marks best fit per tool, not per need.
- **Fields the node table leaves open.** A cluster's `summary` is its name (the table lists no sentence for clusters). A cluster's `roles` is the clusters file's `used_by`. A need's `phase` is the list of phases, as the need note holds it. A tool's `status` is null when its note is missing or fails its schema; `presence` is the note's override, or else the kind family's; `note` is null when the vault has no note for a node.
- **`days`** is worked out on each request from the cached graph and today (`AGENTIC_OS_TODAY` or the local date, as the move commands read it), so a cached answer never holds yesterday's count. It comes from `moved_on`, never from a file time.
- **Relations.** A node's place is its own id for a cluster and its `cluster` field otherwise; free notes have none, so a `link` to or from a free note enters no relation. Each relation carries all six kinds, zeros included, and pairs are ordered `a < b`. The tier relation is the sum of the cluster relations between clusters of different tiers. "Never stored" is read as never written anywhere; the answer sits in the read module's in-memory cache like the other routes'.
- **An edge to an id that is not a node** (a `Needs` cell naming an unknown need, say) is left out. None exists in the committed snapshot.
- **Registry `metrics` for nodes**: tier is false (no cross-reference touches a tier), the other four true. Every edge kind is true; ticket 26's `similar` goes in false.

Open points for the owner:

1. **The page polls this route**, and every request after a vault change rebuilds the graph and parses every note body for wikilinks (842 tool notes). It is fast enough here; a derived index can replace it later behind the read module.
2. **Ticket 26** adds the metrics, `similar` and the stack findings. They fit as add-only keys on the node and answer schemas; the registry gains `similar` with `metrics: false`.
3. **Shared files with other branches.** `engine/read/matrix.ts`, `engine/schema/json-schema.ts`, `tests/json-schema-export.test.ts` and the README's route and layout sections changed, so expect a small merge with any branch that touches them.

**2026-12-03, review fixes.** One commit on top of `5c95caa`: `c312f5e`, on the same branch, not merged or pushed. `npx tsc --noEmit` and the full `npx vitest run` pass (1444 tests, 3 skipped); `npm run lint` is unchanged (0 errors, 1 finding, 162 to do).

- **A vocabulary that cannot be read** no longer makes the graph answer 500. The route passes the reason on as `{ problem }`, as the summary route does for lint, and the graph gives no kind family, so `presence` comes from the notes alone. Tested.
- **Each node id is returned once**, compared without regard to case as lint compares ids. The first in the order tiers, clusters, needs, tools, free notes is kept. So a free note named like a matrix id is left out (lint already reports it as an error), and links resolve to the matrix node. Only a node's own note is read for `link` edges. Tested.
- **`overlaps` edges** now pass the same "both ends are nodes" check as every other kind.
- **Shared code.**
  - `engine/routes/snapshot.ts` reads the snapshot for both routes and holds their two refusal messages.
  - `engine/core/order.ts` holds `compareText`, `byId` and `zeroCounts`.
  - `today` moved from `engine/commands/move.ts` to `engine/core/today.ts`; promote, retire and the graph route import it from there.
  - In the builder, the cluster and tier relations share one pair-counting helper.
- **The day-one test** also checks that the move log is empty. "Every need uncovered" is a stack finding, so it is checked in ticket 26, once findings exist.
- **`matrixCommit` in the answer** goes beyond the spec's routes table, which lists nodes, edges, metrics, relations, findings and the unlinked count. It is kept so the graph says which matrix it describes, as the summary route does.
