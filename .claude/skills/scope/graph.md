# The graph of one effort

A scope page that asks "what relates to what" reads a Graphify graph built over one effort alone. The graph lives in `.scope-graphs/<effort>/`, which git ignores, and is named on every command, so the project's default `graphify-out/` stays free.

**Nothing the packet states is taken from the graph.** Tickets, statuses, blockers, links and line ranges come from the packet. The graph adds relations the packet cannot state.

## What a graph holds

Two layers, built separately:

| Layer | Holds | Built by | Cost |
|---|---|---|---|
| Structure | one node per file and per heading, with its file and heading line; `contains` and `references` edges, all tagged `EXTRACTED` | `graphify update`, no model | under a second |
| Concepts | named concepts and the relations between them, tagged `EXTRACTED`, `INFERRED` or `AMBIGUOUS` | Graphify's model pass | see Build |

A heading node gives the line its heading is on (`source_location`, as `L<line>`), not where its section ends. Take the end line from the packet's `headings`. The graph is undirected and keeps one edge between two nodes, so it cannot say which way a link points or on which line: the packet's links can.

## The folder

`<graph>` is `.scope-graphs/<effort>`. It mirrors the files the graph covers at their repository paths, so every `source_file` in the graph is a path from the repository root:

```bash
E=<effort>; G=.scope-graphs/$E
mkdir -p $G/.scratch/$E $G/docs/adr
rsync -a --delete --prune-empty-dirs --include='*/' --include='*.md' --exclude='*' .scratch/$E/ $G/.scratch/$E/
rsync -a --delete --include='*.md' --exclude='*' docs/adr/ $G/docs/adr/
cp -p GLOSSARY.md $G/
```

Only markdown is mirrored: the effort's, the glossary and the ADRs. PDFs, images and exports stay out unless the partner asks for them; then add an `--include` for that extension to the first `rsync`.

## Is there a graph, and is it current?

- **None:** `<graph>/graphify-out/graph.json` does not exist. Tell the partner the page needs a graph of the effort and that none exists, and offer to build it (see Build). The page is drawn only once the graph exists.
- **Stale:** this prints every covered file newer than the graph. No output means current.

  ```bash
  find .scratch/$E docs/adr GLOSSARY.md -name '*.md' -newer $G/graphify-out/graph.json
  ```

  When it prints files, update the graph (see Update) before querying. If the partner declines, the page says the graph is older than those files.
- **Structure only:** no link in `graph.json` has `"_origin": "semantic"`. Pages that need concepts need the model pass.

## Build

Before the first build of an effort's graph, count what it would read and show the partner:

```bash
find .scratch/$E docs/adr GLOSSARY.md -name '*.md' | wc -l
cat $(find .scratch/$E docs/adr GLOSSARY.md -name '*.md') | wc -w
```

Tell them the number of files and words, that the structure layer is free, and that the concepts layer is a model pass over every file (for scale: 19 files of about 27,000 words took one subagent about 175,000 tokens and six and a half minutes). They choose: both layers, structure only, or nothing. Build only what they chose.

1. Mirror the files (The folder).
2. Structure: `graphify update $G`.
3. Concepts, when chosen: follow the Graphify skill's build with `$G` as the working directory and `.` as the path, with three differences:
   - give its structural step (Part A) the `document` files as well as the code files, so the structure layer is merged into the same graph and not replaced;
   - stop after the graph and the manifest are written: leave out community labels, the HTML view, the pasted report and the offer to explore;
   - tell the partner the tokens each extraction subagent used.

## Update

Mirror the files again, then `graphify update $G`. Graphify re-reads only files whose content changed, and the concepts layer is kept.

To bring the concepts layer up to date as well, follow the Graphify skill's `--update` runbook with `$G` as the working directory. It sends the model only the changed files, plus any file that yielded no concept last time. Ask the partner first when more than five files would be sent.

## The graph of the skills

No scope page reads a graph of the skills today. The skill chain is the namings in the skill files, which the skills packet already holds; a structure layer built over the chain's 30 `SKILL.md` files held headings only, and no relation between two skills. Build one (in `.scope-graphs/_skills/`, mirroring the packet's `file` paths) only when the partner asks what the skills share beyond their hand-offs, and then with the concepts layer, under Build above.

## Asking the graph

Run from the repository root and always name the graph:

```bash
graphify query "<question>" --graph $G/graphify-out/graph.json
graphify path "<A>" "<B>" --undirected --graph $G/graphify-out/graph.json
graphify explain "<node>" --graph $G/graphify-out/graph.json
graphify section "<heading>" --graph $G/graphify-out/graph.json
```

Exit code 3 means the name matches several nodes, and the candidates are printed: show them to the partner and ask. Exit code 4 means nothing matches: say so plainly, and never present an empty answer as "nothing is related".

Every edge taken from an answer keeps its tag, and the tag decides how it is drawn: see "Relations from the graph" in the skill.
