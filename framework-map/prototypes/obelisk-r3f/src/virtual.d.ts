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
  }

  export interface ObeliskData {
    /** The layout of a window that is not a phone held upright. */
    flat: StackLayout;
    /** The wrapped layout, for a phone held upright. */
    wrapped: StackLayout;
    metrics: StackMetrics;
    tools: Record<string, ToolFacts>;
    tiers: { id: string; label: string; tools: number }[];
    clusters: Record<string, { label: string; tier: string; tools: number }>;
    /** The seven filters, each with its values, their names and how many tools have each. */
    filters: { name: import('../../../src/state').FilterName; values: { value: string; label: string; tools: number }[] }[];
    /** The needs, under the phases they are scheduled in. */
    needs: { phase: string; needs: { id: string; label: string; tools: number }[] }[];
    phases: { id: string; tools: number }[];
    generated: string;
  }

  const data: ObeliskData;
  export default data;
}
