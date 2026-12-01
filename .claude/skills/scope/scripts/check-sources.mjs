// The one rule on how an element of a native diagram cites a file, shared by
// every such page: the lines cited exist, in the packet or, for a file outside
// the effort, where the graph has a node; and the citation is in the form its
// file calls for. A committed file goes in `sources`, where Archify verifies
// it; an uncommitted one is named in the element's text.
import { within } from './graph.mjs';

export const where = ({ path, line, end_line }) => `${path}:${line}-${end_line}`;

/**
 * `sources` are `{ form: 'verified' | 'text', path, line, end_line }`.
 * `isUncommitted(path)` says which form a file calls for; `nameIt` is how the
 * page writes the text form, for the message.
 */
export function sourceFindings(id, sources, { ranges, graph = null, isUncommitted, nameIt }) {
  if (sources.length === 0) return [{ rule: 'source/missing', message: `"${id}" cites no source` }];
  const findings = [];
  for (const source of sources) {
    const known = ranges.get(source.path);
    const sound = Number.isInteger(source.line) && Number.isInteger(source.end_line) && source.line <= source.end_line;
    const inPacket = sound && (known ?? []).some((range) => range.line <= source.line && source.end_line <= range.end_line);
    const inGraph = sound && !known && graph !== null && graph.nodes.some((node) => within(node, source));
    if (!inPacket && !inGraph) {
      const reason = known ? 'those lines are not in the packet' : graph === null ? 'the packet has no such markdown file' : 'neither the packet nor the graph has such a place';
      findings.push({ rule: 'source/not-in-packet', message: `"${id}" cites ${where(source)}: ${reason}` });
    } else if (source.form === 'text' && !isUncommitted(source.path)) {
      findings.push({ rule: 'source/wrong-form', message: `"${id}" names ${source.path} as uncommitted, but it is committed: cite it in \`sources\` so Archify verifies it` });
    } else if (source.form === 'verified' && isUncommitted(source.path)) {
      findings.push({ rule: 'source/wrong-form', message: `"${id}" cites ${source.path} in \`sources\`, but it is uncommitted: ${nameIt(source)}` });
    }
  }
  return findings;
}
