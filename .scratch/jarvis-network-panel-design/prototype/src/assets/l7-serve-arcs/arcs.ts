/**
 * The L7 relations' pure parts (spec revision 3, D11; ticket 38). No three.js.
 *
 * - `servedArcsOf`: which serve arcs a hover or focus draws (L7.1). At rest, none (owner ruling). A
 *   tool draws its own serve edges; a need, those of the tools that serve it; a cluster, those of
 *   its member tools. A hover and a focus together draw both sets, each arc once.
 * - `arcSegmentStyles`: the alpha and halo alpha of each segment of one arc drawn as a vector line
 *   (L7.1 and L7.2): drawn out from its start up to `grow`, dashed or solid, with a travelling pulse
 *   that only ever brightens (the shape of the v1 ribbon shader's pulse, kept for today's timing).
 */

export type Pair = [string, string];

/** The serve edges ([tool, need]) of every target among `targets` (empty ones are skipped), each once, in the data order. */
export function servedArcsOf(pairs: readonly Pair[], targets: readonly (string | null | undefined)[], clusterOf: (tool: string) => string | null): Pair[] {
  const want = new Set(targets.filter((t): t is string => !!t));
  if (!want.size) return [];
  return pairs.filter(([tool, need]) => want.has(tool) || want.has(need) || want.has(clusterOf(tool) ?? '\u0000'));
}

export interface ArcStyleInput {
  /** How many segments the arc is drawn in. */
  segments: number;
  alpha: number;
  haloAlpha: number;
  /** How far along the arc it is drawn, 0 to 1, from its start. */
  grow: number;
  /** Every other segment off. */
  dashed: boolean;
  /** Pulses: 1 on, 0 off (reduced motion). */
  pulse: number;
  /** Seconds. */
  time: number;
  /** Per arc, so pulses do not march in step. */
  seed: number;
  /** A pulse's peak brightening, as a share of the base alpha. */
  pulseGain: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Each segment's alpha and halo alpha, from the arc's start to its end. */
export function arcSegmentStyles(input: ArcStyleInput): { alpha: number; haloAlpha: number }[] {
  const { segments, alpha, haloAlpha, grow, dashed, pulse, time, seed, pulseGain } = input;
  const out: { alpha: number; haloAlpha: number }[] = [];
  for (let i = 0; i < segments; i += 1) {
    const end = (i + 1) / segments, mid = (i + 0.5) / segments;
    if (end > grow + 1e-9 || (dashed && i % 2 === 1)) { out.push({ alpha: 0, haloAlpha: 0 }); continue; }
    const head = (((mid * 1.5 - time * 0.6 + seed) % 1) + 1) % 1;
    const k = pulse * smooth(0.82, 0.97, head) * (1 - smooth(0.97, 1, head));
    const lift = 1 + pulseGain * k;
    out.push({ alpha: Math.min(1, alpha * lift), haloAlpha: Math.min(1, haloAlpha * lift) });
  }
  return out;
}
