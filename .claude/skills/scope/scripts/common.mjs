// What every subcommand of the scope helper shares: the error for a request it
// cannot answer (exit code 2), and reading a JSON file it was given.
import { readFileSync } from 'node:fs';

/** A request the helper cannot answer: printed as `{ "error": … }` with exit code 2. */
export class Unanswerable extends Error {}

/**
 * A request that names something the helper cannot settle on: several things
 * match (exit code 3, with the candidates in `detail`) or none does (4).
 */
export class Undecided extends Error {
  constructor(message, exitCode, detail = {}) {
    super(message);
    this.exitCode = exitCode;
    this.detail = detail;
  }
}

export function readJson(path, what) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    throw new Unanswerable(`cannot read the ${what} at ${path}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Unanswerable(`the ${what} at ${path} is not JSON`);
  }
}
