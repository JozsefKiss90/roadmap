import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readGraph } from '../../src/data.ts';
import { decisionStep } from '../../src/display.ts';
import { layoutStack, STACK_METRICS, WRAPPED_STACK } from '../../src/layout.ts';
import { FILTER_NAMES } from '../../src/state.ts';
import type { Vocabulary } from '../../src/validate.ts';

const inToolDiscovery = (name: string): string =>
  fileURLToPath(new URL(`../../../tool-discovery/${name}`, import.meta.url));

/**
 * Serves `virtual:obelisk-data`: the branch's graph run through the map's own layout function at
 * build time (ADR 0002), in its two forms, with what the prototype shows of each tool. Every count
 * comes from the graph; nothing here is typed in.
 */
function obeliskData(): Plugin {
  const id = 'virtual:obelisk-data';
  const resolved = String.fromCharCode(0) + id;
  const graphPath = inToolDiscovery('tool-framework.graph.json');
  const vocabularyPath = inToolDiscovery('vocabulary.json');
  return {
    name: 'obelisk:data',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(loaded) {
      if (loaded !== resolved) return undefined;
      this.addWatchFile(graphPath);
      this.addWatchFile(vocabularyPath);
      const vocabulary = JSON.parse(readFileSync(vocabularyPath, 'utf8')) as Vocabulary;
      const graph = JSON.parse(readFileSync(graphPath, 'utf8'));
      const index = readGraph(graph, vocabulary);
      const data = {
        flat: layoutStack(index),
        wrapped: layoutStack(index, STACK_METRICS, WRAPPED_STACK),
        metrics: STACK_METRICS,
        tools: Object.fromEntries(
          index.tools.map((tool) => [
            tool.id,
            {
              label: tool.label,
              step: decisionStep(tool.decision_class),
              decisionClass: tool.decision_class,
              kind: tool.kind,
              capability: tool.capability,
              // What the lenses and the filters ask of a tool.
              facets: index.facetsOf(tool.id),
              needs: index.needsOf(tool.id).map((served) => served.need.id),
              phases: index.phases.filter((phase) => index.scheduled(tool.id, phase)),
            },
          ]),
        ),
        tiers: index.tiers.map((tier) => ({ id: tier.id, label: tier.label, tools: index.toolCountOf(tier.id) })),
        clusters: Object.fromEntries(
          index.tiers.flatMap((tier) =>
            index.clustersOf(tier.id).map((cluster) => [cluster.id, { label: cluster.label, tier: tier.id, tools: index.toolsOf(cluster.id).length }]),
          ),
        ),
        filters: FILTER_NAMES.map((name) => ({
          name,
          values: index.filterValues(name).map((value) => ({
            value,
            label: name === 'used' || name === 'operated' ? index.roleName(value) : name === 'stream' ? index.streamName(value) : value,
            tools: index.toolCountWith(name, value),
          })),
        })),
        needs: index.needsByPhase.map(({ phase, needs }) => ({
          phase,
          needs: needs.map((need) => ({ id: need.id, label: need.label, tools: index.servingToolsOf(need.id).length })),
        })),
        phases: index.phases.map((phase) => ({ id: phase, tools: index.toolCountIn(phase) })),
        generated: graph.meta.generated as string,
      };
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(data))});`;
    },
  };
}

/** The short commit the prototype is built from, for its stamp. */
function buildId(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'no commit';
  }
}

// One self-contained file, dist/obelisk-r3f.html, with code, data and fonts inlined. It is the
// prototype's own output: the production map's build and publish path are not touched.
export default defineConfig({
  root: import.meta.dirname,
  define: { __BUILD_ID__: JSON.stringify(buildId()) },
  plugins: [obeliskData(), viteSingleFile({ removeViteModuleLoader: true })],
  resolve: { dedupe: ['three', 'react', 'react-dom'] },
  build: {
    outDir: 'dist',
    // Two pages are built, one at a time, into the same folder: the stack (obelisk-r3f.html) and the
    // close-up asset (ENTRY=obsidian-asset.html).
    emptyOutDir: false,
    rolldownOptions: { input: process.env.ENTRY ?? 'obelisk-r3f.html' },
  },
  server: { fs: { allow: ['../../..'] } },
});
