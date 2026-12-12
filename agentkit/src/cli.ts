import { lintBoundary } from './boundary/lint.ts';

const USAGE = `Usage: agentkit lint-boundary <package-dir> [--root <dir>] [--forbid-path <path>]... [--forbid-term <word>]...

  --root         the repository root that forbidden paths are relative to (default: the package's parent)
  --forbid-path  a path, relative to the root, that the package may not import from
  --forbid-term  a word that may not appear anywhere in the package, in any case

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

function main(argv: string[]): number {
  const [command, ...args] = argv;
  try {
    if (command === 'lint-boundary') return lintBoundaryCommand(args);
    throw new UsageError(command === undefined ? 'Name a command.' : `Unknown command ${command}.`);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    console.error(`${error.message}\n\n${USAGE}`);
    return 2;
  }
}

process.exitCode = main(process.argv.slice(2));
