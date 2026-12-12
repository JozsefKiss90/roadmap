import { readFileSync } from 'node:fs';
import { lintBoundary } from './boundary/lint.ts';
import { checkAddOnly } from './schema/add-only.ts';
import { loadSchema } from './schema/schemas.ts';
import { validate } from './schema/validate.ts';

const USAGE = `Usage:
  agentkit lint-boundary <package-dir> [--root <dir>] [--forbid-path <path>]... [--forbid-term <word>]...
  agentkit validate <schema-name-or-file> <document.json>...
  agentkit schema-check <old.schema.json> <new.schema.json>

  --root         the repository root that forbidden paths are relative to (default: the package's parent)
  --forbid-path  a path, relative to the root, that the package may not import from
  --forbid-term  a word that may not appear anywhere in the package, in any case

  validate       checks each document against a schema in agentkit/schema (by name, e.g. run-record) or a schema file
  schema-check   checks that the new version of a schema only adds to the old one (schema/README.md)

Exit status: 0 no violations, 1 violations, 2 called wrongly.`;

class UsageError extends Error {}

function lintBoundaryCommand(args: string[]): number {
  let packageDir: string | undefined;
  let root: string | undefined;
  const forbiddenPaths: string[] = [];
  const forbiddenTerms: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? '';
    if (arg === '--root' || arg === '--forbid-path' || arg === '--forbid-term') {
      const value = args[++i];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${arg} needs a value.`);
      if (arg === '--root') root = value;
      else if (arg === '--forbid-path') forbiddenPaths.push(value.replace(/\/+$/, ''));
      else forbiddenTerms.push(value);
    } else if (arg.startsWith('--')) {
      throw new UsageError(`Unknown option ${arg}.`);
    } else if (packageDir === undefined) {
      packageDir = arg;
    } else {
      throw new UsageError(`Unexpected argument ${arg}.`);
    }
  }
  if (packageDir === undefined) throw new UsageError('Name the package directory.');

  const violations = lintBoundary(packageDir, { root, forbiddenPaths, forbiddenTerms });
  for (const v of violations) console.log(`${v.file}:${v.line} ${v.rule} ${v.target}: ${v.text}`);
  console.log(violations.length === 0 ? 'boundary: no violations' : `boundary: ${violations.length} violation(s)`);
  return violations.length === 0 ? 0 : 1;
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new UsageError(`Cannot read ${path}: ${(error as Error).message}`);
  }
}

function schemaFrom(nameOrPath: string) {
  try {
    return loadSchema(nameOrPath);
  } catch (error) {
    throw new UsageError(`Cannot load schema ${nameOrPath}: ${(error as Error).message}`);
  }
}

function validateCommand(args: string[]): number {
  const [schemaName, ...files] = args;
  if (schemaName === undefined || files.length === 0) throw new UsageError('Name a schema and at least one document.');
  const schema = schemaFrom(schemaName);
  let failed = 0;
  for (const file of files) {
    const errors = validate(schema, readJson(file));
    if (errors.length > 0) failed++;
    for (const e of errors) console.log(`${file}: ${e.path || '/'} ${e.message}`);
  }
  console.log(`validate: ${files.length - failed} valid, ${failed} invalid`);
  return failed === 0 ? 0 : 1;
}

function schemaCheckCommand(args: string[]): number {
  if (args.length !== 2) throw new UsageError('Name the old and the new schema file.');
  const violations = checkAddOnly(schemaFrom(args[0] as string), schemaFrom(args[1] as string));
  for (const v of violations) console.log(`${v.rule} ${v.path}`);
  console.log(violations.length === 0 ? 'schema-check: add-only' : `schema-check: ${violations.length} violation(s)`);
  return violations.length === 0 ? 0 : 1;
}

function main(argv: string[]): number {
  const [command, ...args] = argv;
  try {
    if (command === 'lint-boundary') return lintBoundaryCommand(args);
    if (command === 'validate') return validateCommand(args);
    if (command === 'schema-check') return schemaCheckCommand(args);
    throw new UsageError(command === undefined ? 'Name a command.' : `Unknown command ${command}.`);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n\n${USAGE}`);
    return 2;
  }
}

process.exitCode = main(process.argv.slice(2));
