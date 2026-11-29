/**
 * The claims ledger's row format (spec.md, "Claims ledger"). The ledger itself is ../ledger.json, written by
 * the researcher agent; it is the only hand-over between research and design.
 */

export const GRADES = ['measured', 'modelled', 'conceptual', 'commentary'] as const;
export type Grade = (typeof GRADES)[number];

export type Source = {
  id: string;
  title: string;
  publisher: string;
  year: number;
  doi?: string;
  /** The file in the feature's folder. */
  file: string;
  /** The licence, and whether a figure may be redrawn or cropped. */
  licence: string;
  /** The result of the licence check: whether a page may crop the source's figures without asking. */
  cropAllowed: boolean;
  /** Set for the AI 2027 roadmap and its transcripts: their claims may serve the planning act only. */
  planningOnly?: boolean;
  /** What the source measures. */
  measures: string;
  grade: Grade;
};

export type Claim = {
  id: string;
  /** The claim in words, as the source supports it. */
  wording: string;
  /** The value, when the claim is a number. */
  value?: number;
  unit?: string;
  /** The id of a source. */
  source: string;
  /** Where in the source: page, figure, table or timestamp region. */
  place: string;
  grade: Grade;
  /** Ids of related claims, across sources. */
  related: string[];
  /** The numbers of the pages that use the claim. */
  pages: number[];
  /** What the measure leaves out. */
  leavesOut: string;
};

/** A source figure a page may reuse: redrawn from its values, or cropped when they cannot be recovered. */
export type Figure = {
  id: string;
  source: string;
  place: string;
  shows: string;
  values: 'recoverable' | 'not-recoverable';
  /** A crop on a page also needs Source.cropAllowed. */
  treatment: 'redraw' | 'crop';
  why: string;
  /** Ids of the claims whose values come from the figure. */
  claims: string[];
  pages: number[];
};

/** For the gap page: a question no source answers, a point where sources disagree, or a limit that matters for planning. */
export type Gap = { id: string; kind: 'unanswered' | 'disagreement' | 'limit'; question: string; claims: string[]; sources: string[] };

export type Ledger = { about: string; grades: Grade[]; sources: Source[]; claims: Claim[]; figures: Figure[]; gaps: Gap[] };

/** A value as a page shows a relative change: a sign, the number, and %. The minus is U+2212. */
export const signedPercent = (value: number): string => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}%`;

/** A ledger text without its closing full stop, for a record that sets its own stops between parts. */
export const unstopped = (text: string): string => text.replace(/\.\s*$/, '');

/** Looks up a source; a page that names a source the ledger lacks fails the build. */
export function sourceIn(ledger: Ledger, id: string): Source {
  const source = ledger.sources.find((each) => each.id === id);
  if (!source) throw new Error(`The ledger has no source "${id}".`);
  return source;
}

/** What a source mark opens: the source, where in it a page's claims come from, and what they leave out. */
export function sourceRecord(ledger: Ledger, sourceId: string, page: number): { source: Source; places: string[]; leavesOut: string[] } {
  const source = sourceIn(ledger, sourceId);
  const claims = ledger.claims.filter((claim) => claim.source === source.id && claim.pages.includes(page));
  return {
    source,
    places: [...new Set(claims.map((claim) => claim.place))],
    // Rows from one source share most of what they leave out: each sentence once.
    leavesOut: [...new Set(claims.flatMap((claim) => claim.leavesOut.split(/(?<=\.)\s+(?=[A-Z])/)))],
  };
}

/** Looks up a claim; a drawing that names a claim the ledger lacks fails the build. */
export function claimIn(ledger: Ledger, id: string): Claim {
  const claim = ledger.claims.find((each) => each.id === id);
  if (!claim) throw new Error(`The ledger has no claim "${id}".`);
  return claim;
}
