/**
 * The ledger and page-plan check (ticket 02): what the check command measures before it opens the built set.
 * The ledger (../ledger.json) is the researcher's hand-over; the page plan (../page-plan.json) says what each
 * page shows. Neither may name what the other lacks.
 *
 * Usage, from infographics/: npm run check:ledger (also measurement 0 of npm run check)
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ledgerPath, planPath } from './page.mjs';

/** The acts of the arc (spec.md, "The arc"): Frame and Record around the six acts of the argument. */
export const ACTS = ['frame', 'shift', 'exposure', 'inside-work', 'markets', 'balance', 'plan', 'record'];
export const PAGE_COUNT = { least: 15, most: 40 };
/** A figure is redrawn from its values; only when they cannot be recovered is it cropped (spec.md, "Reusing source figures"). */
const TREATMENTS = { recoverable: ['redraw'], 'not-recoverable': ['crop'] };
const GAP_KINDS = ['unanswered', 'disagreement', 'limit'];

const blank = (value) => typeof value !== 'string' || value.trim() === '';
const duplicates = (ids) => ids.filter((id, i) => ids.indexOf(id) !== i);

/** Every problem with the ledger and the page plan, as sentences; none means both pass. */
export function ledgerProblems(ledger, plan) {
  const problems = [];
  const grades = new Set(ledger.grades);
  const sources = new Map(ledger.sources.map((source) => [source.id, source]));
  const planPages = new Map(plan.pages.map((page) => [page.number, page]));
  const claims = new Map(ledger.claims.map((claim) => [claim.id, claim]));

  for (const id of duplicates(ledger.sources.map((source) => source.id))) problems.push(`two sources have the id ${id}`);
  for (const source of ledger.sources) {
    for (const field of ['title', 'file', 'licence', 'measures']) if (blank(source[field])) problems.push(`the source ${source.id} has no ${field}`);
    if (!grades.has(source.grade)) problems.push(`the source ${source.id} has no grade`);
    if (typeof source.cropAllowed !== 'boolean') problems.push(`the source ${source.id} does not record whether its licence allows a crop`);
  }

  for (const id of duplicates(ledger.claims.map((claim) => claim.id))) problems.push(`two rows have the id ${id}`);
  for (const claim of ledger.claims) {
    if (!sources.has(claim.source)) problems.push(`the row ${claim.id} has no source the ledger knows ("${claim.source ?? ''}")`);
    if (blank(claim.place)) problems.push(`the row ${claim.id} has no place in its source`);
    if (!grades.has(claim.grade)) problems.push(`the row ${claim.id} has no grade`);
    if (blank(claim.wording)) problems.push(`the row ${claim.id} has no wording`);
    if (blank(claim.leavesOut)) problems.push(`the row ${claim.id} does not say what its measure leaves out`);
    if ((claim.value === undefined) !== (claim.unit === undefined)) problems.push(`the row ${claim.id} has a value without a unit, or a unit without a value`);
    for (const other of claim.related ?? []) {
      if (!claims.has(other)) problems.push(`the row ${claim.id} is related to ${other}, which has no row`);
      else if (!(claims.get(other).related ?? []).includes(claim.id)) problems.push(`the row ${claim.id} is related to ${other}, but not the other way round`);
    }
    // A row says which pages use it; a row no page uses says so with an empty list.
    if (!Array.isArray(claim.pages)) problems.push(`the row ${claim.id} does not say which pages use it (an unused row names none)`);
    for (const number of claim.pages ?? []) {
      const page = planPages.get(number);
      if (!page) problems.push(`the row ${claim.id} names page ${number}, which the page plan lacks`);
      else if (sources.get(claim.source)?.planningOnly && page.act !== 'plan') problems.push(`the row ${claim.id} comes from ${claim.source}, which serves the planning act only, but names page ${number} (${page.act})`);
    }
  }

  for (const figure of ledger.figures ?? []) {
    if (!sources.has(figure.source)) problems.push(`the figure ${figure.id} has no source the ledger knows`);
    if (blank(figure.place)) problems.push(`the figure ${figure.id} has no place in its source`);
    if (!(TREATMENTS[figure.values] ?? []).includes(figure.treatment)) problems.push(`the figure ${figure.id} is ${figure.treatment ?? 'neither redrawn nor cropped'} with values ${figure.values ?? 'unstated'}`);
    for (const id of figure.claims ?? []) if (!claims.has(id)) problems.push(`the figure ${figure.id} names the row ${id}, which does not exist`);
    for (const number of figure.pages ?? []) if (!planPages.has(number)) problems.push(`the figure ${figure.id} names page ${number}, which the page plan lacks`);
    if (figure.treatment === 'crop' && (figure.pages ?? []).length > 0 && !sources.get(figure.source)?.cropAllowed) problems.push(`the figure ${figure.id} is cropped onto a page, but the licence of ${figure.source} does not allow a crop without permission`);
  }

  for (const gap of ledger.gaps ?? []) {
    if (!GAP_KINDS.includes(gap.kind)) problems.push(`the gap ${gap.id} is of no known kind (${GAP_KINDS.join(', ')})`);
    if (blank(gap.question)) problems.push(`the gap ${gap.id} has no question`);
    for (const id of gap.claims ?? []) if (!claims.has(id)) problems.push(`the gap ${gap.id} names the row ${id}, which does not exist`);
  }

  const { least, most } = PAGE_COUNT;
  if (plan.pages.length < least || plan.pages.length > most) problems.push(`the page plan has ${plan.pages.length} pages, not ${least} to ${most}`);
  for (const act of ACTS) if (!plan.pages.some((page) => page.act === act)) problems.push(`the page plan has no page in the act ${act}`);
  for (const id of duplicates(plan.pages.map((page) => page.id))) problems.push(`two planned pages have the id ${id}`);
  plan.pages.forEach((page, i) => {
    if (page.number !== i + 1) problems.push(`the planned page ${page.id} is numbered ${page.number}, not ${i + 1}`);
    if (!ACTS.includes(page.act)) problems.push(`the planned page ${page.number} is in no act of the arc`);
    for (const field of ['headline', 'drawing', 'diagramType']) if (blank(page[field])) problems.push(`the planned page ${page.number} has no ${field}`);
    if (!grades.has(page.grade)) problems.push(`the planned page ${page.number} has no grade`);
    if ((page.claims ?? []).length === 0 && page.act !== 'frame') problems.push(`the planned page ${page.number} draws no claim`);
    for (const id of page.claims ?? []) {
      if (!claims.has(id)) problems.push(`the planned page ${page.number} names the row ${id}, which does not exist`);
      else if (!(claims.get(id).pages ?? []).includes(page.number)) problems.push(`the planned page ${page.number} names the row ${id}, which does not name the page`);
    }
  });
  for (const claim of ledger.claims) {
    for (const number of claim.pages ?? []) {
      const page = planPages.get(number);
      if (page && !(page.claims ?? []).includes(claim.id)) problems.push(`the row ${claim.id} names page ${number}, whose plan does not list it`);
    }
  }
  return problems;
}

/** The ledger and the page plan as files. */
export function readLedgerAndPlan() {
  return { ledger: JSON.parse(readFileSync(ledgerPath, 'utf8')), plan: JSON.parse(readFileSync(planPath, 'utf8')) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let problems;
  try {
    const { ledger, plan } = readLedgerAndPlan();
    problems = ledgerProblems(ledger, plan);
    if (problems.length === 0) console.log(`pass  the ledger (${ledger.sources.length} sources, ${ledger.claims.length} rows) and the page plan (${plan.pages.length} pages) agree`);
  } catch (error) {
    problems = [String(error.message ?? error)];
  }
  for (const problem of problems) console.log(`FAIL  ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
}
