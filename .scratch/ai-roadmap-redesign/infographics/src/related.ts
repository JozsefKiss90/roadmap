/**
 * Cross-references between pages (spec.md, user story 6): pages that share a finding point at each other. They
 * come from the ledger alone. Two pages share a finding when a row is on both, or when a row on one is related
 * to a row on the other; the ledger links related rows both ways, so the pages point both ways too.
 */
import ledgerJson from '../../ledger.json';
import type { Ledger } from './ledger.ts';
import { SET } from './set.ts';
import type { SetPage } from './set.ts';

const ledger = ledgerJson as Ledger;
const rows = new Map(ledger.claims.map((claim) => [claim.id, claim]));

export type RelatedPage = Readonly<{
  page: SetPage;
  /** How many rows on the other page are on this page too, or are related to one of its rows. */
  findings: number;
  /** One of them, in the ledger's words: the thread to follow. A row on both pages is preferred. */
  thread: string;
}>;

/** The pages a page shares a finding with, in page order. */
export function relatedPages(number: number): RelatedPage[] {
  /** For each other page, the rows on it that this page reaches; the rows on both pages first. */
  const reached = new Map<number, { both: Set<string>; linked: Set<string> }>();
  const at = (other: number) => reached.get(other) ?? reached.set(other, { both: new Set(), linked: new Set() }).get(other)!;
  for (const row of ledger.claims.filter((claim) => claim.pages.includes(number))) {
    for (const other of row.pages) if (other !== number) at(other).both.add(row.id);
    for (const id of row.related) for (const other of rows.get(id)?.pages ?? []) if (other !== number) at(other).linked.add(id);
  }
  return [...reached]
    .sort(([a], [b]) => a - b)
    .flatMap(([other, { both, linked }]) => {
      const page = SET.find((each) => each.number === other);
      const ids = [...new Set([...both, ...linked])];
      const thread = rows.get(ids[0] ?? '')?.wording;
      return page && thread ? [{ page, findings: ids.length, thread }] : [];
    });
}
