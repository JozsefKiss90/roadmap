# Glossary drift

Two lists in the terminal for one effort: terms it uses that `GLOSSARY.md` does not define, and glossary terms it never uses. No page is drawn, so there is no folder, candidate, `check` or `finalize`: after Choose, follow this file in place of the skill's steps 2 to 5.

The glossary's terms and every place a term is written are read by the helper. Only the candidate terms come from a model: they are the concept nodes of the effort's graph. So the result is a prompt for the domain-modeling skill, never a verdict.

## Before running

The effort's graph must exist, be current and have its concepts layer. Test all three as [graph.md](graph.md) says, and follow it when one fails. A structure-only graph gives no list: the helper refuses it.

## Run

```bash
node <skill>/scripts/scope.mjs drift <effort> .scope-graphs/<effort>/graphify-out/graph.json
```

Exit code 2 is a request it could not answer: report the `error` it printed and stop. Otherwise it prints:

| Field | Holds |
|---|---|
| `advisory` | the sentence to print first, word for word |
| `missing` | concepts whose words the effort writes and the glossary does not define, most files first. `term` is the concept's name without its note in brackets; `appears` gives each file and heading with the lines; `glossary_avoids_for` names the glossary term to use when the glossary lists this one under `_Avoid_` |
| `coined` | concepts the glossary does not define and whose words the effort never writes: names the model gave to something there. Same fields as `missing` |
| `unused` | glossary terms the effort's markdown never writes, each with its glossary section and line |
| `set_aside` | concepts not listed as terms, with the reason: a statement, or a name written like a package, file or command |
| `counts` | glossary terms read, concepts of the effort, and the size of each list |

A concept that differs from a glossary term only by case or plural counts as defined, and a glossary term the effort writes in another case or number counts as used. Plurals in `-s`, `-es` and `-ies` are matched, and `-ses` with `-sis`; other irregular plurals (`criteria`, `indices`) are not. Concepts the graph found in the glossary itself or in the ADRs are not candidates.

## Print

Copy from the output; add no term and drop none.

1. The `advisory` sentence.
2. **Used and not defined (`<count>`)**: one line per `missing` entry: the term, then each file with its headings. Put `glossary says to use <term>` after an entry with `glossary_avoids_for`.
3. **Named by the model only (`<count>`)**: the `coined` entries, each with its file and heading. Say that the effort does not write these words, so each is a name the model gave to something there.
4. **Defined and not used (`<count>`)**: the `unused` terms grouped under their glossary section. A section with all its terms unused is one line: the section and the count.
5. One line: how many concepts were set aside and why, by reason. List them only if the partner asks.
6. The next step: the domain-modeling skill decides what to define, rename or prune. This skill changes neither the glossary nor the tracker.
