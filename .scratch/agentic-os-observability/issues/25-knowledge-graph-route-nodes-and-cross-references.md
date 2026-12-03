# 25: The knowledge-graph route: nodes and cross-references

**What to build:** A read-only GET route returns the Knowledge Visualizer's graph of the catalogue: every tier, cluster, tool, need and free note, every cross-reference between them with its evidence, and the relations between clusters and between tiers. It is built in memory through the Markdown Engine's read module. See the [Jarvis spec](../spec-jarvis.md), sections "Knowledge Visualizer graph" and "Read-only routes", stories 5, 68 and 69.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The route returns the five node kinds with the fields of the spec's node table. Ids are bare matrix ids, or the file name for a free note.
- [ ] Membership in a cluster or a tier is a field on the node, never an edge.
- [ ] The six cross-reference kinds (`serves`, `overlaps`, `implements`, `home`, `replaces`, `link`) are read from the snapshot and the vault, with direction stored and an evidence string naming the column or note each came from. `serves` carries best fit and `overlaps` its group name.
- [ ] A wikilink inside a generated block makes no edge. One outside it makes a `link` edge.
- [ ] The relation between two clusters is returned per kind, and the relation between two tiers as the same sum one level up. Neither is stored.
- [ ] The route returns the count of unlinked tools (tools with no cross-reference).
- [ ] The graph reads no database and no file times, and is cached with the read module's key: the snapshot's matrix commit plus the vault's file count and newest modification time.
- [ ] The node and edge shapes are one zod schema beside the note schemas, add-only, and exported as JSON Schema with them.
- [ ] One registry holds every node and edge kind: label, colour slot, shape, hint, draw order and whether it enters the metrics. Colour and shape values are placeholders until ticket 37.
- [ ] Route tests call the handler directly against a fixture snapshot and vault: every node kind and edge kind with its evidence, membership as fields, the generated-block rule, and the relations. A test compares the fixture folders before and after to show the route writes nothing.
