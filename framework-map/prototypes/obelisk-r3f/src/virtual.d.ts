/** The short commit the prototype was built from. */
declare const __BUILD_ID__: string;

declare module 'virtual:obelisk-data' {
  type DecisionStep = import('../../../src/display').DecisionStep;
  type StackLayout = import('../../../src/layout').StackLayout;
  type StackMetrics = import('../../../src/layout').StackMetrics;

  export interface ToolFacts {
    label: string;
    step: DecisionStep;
    decisionClass: string;
    kind: string;
    capability: string;
    /** What the tool has for each filter. */
    facets: import('../../../src/state').Facets;
    /** The needs it serves, and the phases they are scheduled in. */
    needs: string[];
    phases: string[];
    /** The Lucide icon of its kind family, and the word on its gate badge, if it is gated. */
    icon: import('../../../src/display').KindIcon;
    badge: string | null;
    tier: string;
    cluster: string;
    usedBy: string[];
    operatedBy: string[];
    hosting: string | null;
    stream: string | null;
    gate: string | null;
    decisionSource: string;
    /** The needs it is a best fit for, the clusters it implements, and the tools it overlaps with. */
    bestFitFor: string[];
    implements: string[];
    overlap: { group: string; members: string[] } | null;
    repo: string | null;
    url: string | null;
    stars: number | null;
    lastCommit: string | null;
    licence: string | null;
    verification: string | null;
    note: string | null;
  }

  export interface ClusterFacts {
    label: string;
    tier: string;
    tools: number;
    usedBy: string[];
    operatedBy: string[];
    hosting: string | null;
    stream: string | null;
    gate: string | null;
    implementedBy: string[];
    /** Its tools in the order its cell's grid is filled. */
    order: string[];
  }

  export interface NeedFacts {
    label: string;
    domain: string | null;
    phase: string | null;
    verdict: string | null;
    leadRole: string;
    approach: string | null;
    gap: string | null;
    bestFits: string[];
    others: string[];
  }

  export interface ObeliskData {
    /** The layout of a window that is not a phone held upright. */
    flat: StackLayout;
    /** The wrapped layout, for a phone held upright. */
    wrapped: StackLayout;
    metrics: StackMetrics;
    tools: Record<string, ToolFacts>;
    tiers: { id: string; label: string; tools: number }[];
    clusters: Record<string, ClusterFacts>;
    /** The seven filters, each with its values, their names and how many tools have each. */
    filters: { name: import('../../../src/state').FilterName; values: { value: string; label: string; tools: number }[] }[];
    /** The needs, under the phases they are scheduled in. */
    needs: { phase: string; needs: { id: string; label: string; tools: number }[] }[];
    needInfo: Record<string, NeedFacts>;
    phases: { id: string; tools: number; needs: number }[];
    generated: string;
  }

  const data: ObeliskData;
  export default data;
}

/**
 * L3.5's particle maths (.scratch/jarvis-network-panel-design/prototype, assets/l3-rez-bipyramid/bipyramid.ts),
 * read from its own file through vite.config.ts's alias. Declared here because that prototype is typed
 * under laxer settings than this one; only the part the obsidian bipyramid uses is named.
 */
declare module 'l35:bipyramid' {
  export function bipyramidParticles(
    seed: string,
    halfWidth: number,
    halfHeight: number,
  ): { positions: Float32Array; scale: Float32Array; seed: Float32Array; kind: Float32Array };
}
