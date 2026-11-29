/**
 * The set as the owner moves through it (ticket 03): every page of the page plan, in plan order. A page another
 * ticket has built carries its build; a page not built yet is shown as an empty panel with its planned headline,
 * so the navigation can be judged before the set is whole.
 */
import planJson from '../../page-plan.json';
import { FRAME_PAGES } from './frame-pages.ts';
import { PAGES } from './plan.ts';
import type { ActId, PageSpec } from './plan.ts';

type PlannedPage = { number: number; id: string; act: ActId; headline: string };

export type SetPage = Readonly<{
  id: string;
  number: number;
  act: ActId;
  /** The planned headline, as plain text. */
  headline: string;
  /** The built page, or none when the page is not built yet. */
  built?: PageSpec;
}>;

const built = [...PAGES, ...FRAME_PAGES];

export const SET: readonly SetPage[] = (planJson.pages as PlannedPage[]).map((planned) => ({
  id: planned.id,
  number: planned.number,
  act: planned.act,
  headline: planned.headline,
  built: built.find((page) => page.id === planned.id),
}));

/** The page an address names (#<page id>), or the first page. */
export const pageAt = (hash: string): SetPage => {
  const page = SET.find((each) => each.id === decodeURIComponent(hash.replace(/^#/, ''))) ?? SET[0];
  if (!page) throw new Error('The page plan has no page.');
  return page;
};

/** The page before or after one, or none at either end. */
export const neighbour = (id: string, step: -1 | 1): SetPage | undefined => SET[SET.findIndex((page) => page.id === id) + step];

/** The first page of each act: where the act marker's segments lead. */
export const firstOfAct = (act: ActId): SetPage | undefined => SET.find((page) => page.act === act);
