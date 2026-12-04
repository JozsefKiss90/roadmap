/**
 * Which elements a focus relates to: the focus itself and every end of its one-hop and two-hop
 * pairs. Stars outside that set dim and sink under focus (spec, story 31); the tool star reads it
 * through its `related` prop. Pure: no three.js.
 */
import type { Neighbourhood } from './factory.ts';

export interface HoodSource {
  kindOf(id: string): string | null;
  neighbourhood(focus: string): Neighbourhood;
}

/**
 * The ids related to a focus, or null when nothing should dim: no focus, an unknown id, or a tier
 * (the original draws no neighbourhood for a tier focus; the tier plate shows that focus instead).
 */
export function relatedTo(source: HoodSource, focus: string): ReadonlySet<string> | null {
  const kind = focus ? source.kindOf(focus) : null;
  if (!kind || kind === 'tier') return null;
  const hood = source.neighbourhood(focus);
  const out = new Set<string>([focus]);
  for (const [a, b] of [...hood.one, ...hood.near]) { out.add(a); out.add(b); }
  return out;
}

/** `relatedTo` bound to one source, as the tool star's `related` prop. */
export const relatedOf = (source: HoodSource) => (focus: string) => relatedTo(source, focus);
