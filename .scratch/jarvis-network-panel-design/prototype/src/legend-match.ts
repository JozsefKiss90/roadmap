/**
 * The live legend's one rule (ticket 16): which elements of the scene a legend entry stands for, and
 * how an element reads while an entry is hovered (highlight) or clicked (isolate). Pure, no three.js,
 * so the meta prototype, every asset and the Node tests share it.
 *
 * The value scheme. The panel passes the legend through the contract's own fields:
 *
 *   - `state.hover` is the hovered entry's key while the pointer (or keyboard focus) is on a legend
 *     entry, else the usual node or tier id;
 *   - `state.isolate` is the clicked entry's key, or null.
 *
 * A key is a kind (`tool`, `need`, `cluster`, `tier`, `note`) or a status (`implemented`, `catalogued`,
 * `retired`, `attention`, `active`, `idle`). Statuses apply to tools only and read the frame's scene
 * nodes as sceneState() encodes them: status 0 catalogued, 1 implemented, 2 retired; live 1 active,
 * 2 idle, 3 attention (on an implemented tool). An element also matches its own id and its asset's
 * code, as ticket 12's need glyph and free note already honour (`isolate: 'L5.2'`).
 *
 * How an element reads:
 *   - hovered entry matches it: lit (drawn highlighted), level 0;
 *   - hovered entry does not match it: level 1 (receded), or 2 if an isolated entry does not match it either;
 *   - no hovered entry, isolated entry does not match it: level 2 (isolated away);
 *   - otherwise: level 0, as it is.
 */
import type { AssetState, NodeState } from './contract.ts';

export const LEGEND_KINDS = ['tool', 'need', 'cluster', 'tier', 'note'] as const;
export const LEGEND_STATUSES = ['implemented', 'catalogued', 'retired', 'attention', 'active', 'idle'] as const;
export type LegendKind = (typeof LEGEND_KINDS)[number];
export type LegendKey = LegendKind | (typeof LEGEND_STATUSES)[number];
const KEYS = new Set<string>([...LEGEND_KINDS, ...LEGEND_STATUSES]);

/** True for a legend entry's key (a kind or a status), as opposed to a node or tier id. */
export const isLegendKey = (value: unknown): value is LegendKey => typeof value === 'string' && KEYS.has(value);

/** One element of the scene, as the legend sees it. */
export interface LegendSubject {
  id: string;
  /** Its kind; anything else (the notes wedge) matches no kind. */
  kind: string | null;
  /** The code of the asset that draws it (L5.2), which `isolate` may name. */
  code?: string;
  /** Its scene state; statuses read it (tools only). */
  node?: Pick<NodeState, 'status' | 'live'> | null;
}

/** Whether a legend key (or an element id or asset code) names this element. */
export function legendMatches(key: string, s: LegendSubject): boolean {
  if (key === s.id || key === s.kind || (s.code !== undefined && key === s.code)) return true;
  if (s.kind !== 'tool' || !s.node) return false;
  const { status, live } = s.node;
  switch (key) {
    case 'implemented': return status === 1;
    case 'catalogued': return status === 0;
    case 'retired': return status === 2;
    case 'attention': return status === 1 && live === 3;
    case 'active': return status === 1 && live === 1;
    case 'idle': return status === 1 && live === 2;
    default: return false;
  }
}

/** 0 as it is, 1 receded (another entry hovered), 2 isolated away. */
export type LegendLevel = 0 | 1 | 2;
export interface LegendLook { lit: boolean; level: LegendLevel }
const AS_IS: LegendLook = { lit: false, level: 0 };

/** How one element reads in a frame's state (see the module comment). */
export function legendLook(state: Pick<AssetState, 'hover' | 'isolate'>, s: LegendSubject): LegendLook {
  const hover = isLegendKey(state.hover) ? state.hover : null;
  const away = !!state.isolate && !legendMatches(state.isolate, s);
  if (hover) return legendMatches(hover, s) ? { lit: true, level: 0 } : { lit: false, level: away ? 2 : 1 };
  return away ? { lit: false, level: 2 } : AS_IS;
}

/** What an asset multiplies an element's opacity (or brightness) by, per level. */
export const LEGEND_FADE: Readonly<Record<LegendLevel, number>> = { 0: 1, 1: 0.35, 2: 0.1 };

/** What an asset reports, through its group's `userData.probe()`, of how it drew its elements in the last frame. */
export interface LegendReport { lit: string[]; receded: string[]; isolated: string[] }

/**
 * Records, per frame, how an asset drew each element, for its probe: call `note` for every element
 * the frame considered (drawn or left out because it was isolated away); `report` gives the last
 * frame's record. `begin` starts a frame.
 */
export function legendRecorder() {
  let looks = new Map<string, LegendLook>();
  let next = new Map<string, LegendLook>();
  return {
    begin() { next = new Map(); },
    note(id: string, look: LegendLook) { next.set(id, look); },
    end() { looks = next; },
    report(): LegendReport {
      const out: LegendReport = { lit: [], receded: [], isolated: [] };
      for (const [id, l] of looks) {
        if (l.lit) out.lit.push(id);
        else if (l.level === 1) out.receded.push(id);
        else if (l.level === 2) out.isolated.push(id);
      }
      return out;
    },
  };
}
