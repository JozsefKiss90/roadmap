import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface BoundaryOptions {
  /** Paths relative to the repository root that no file in the package may import from. */
  forbiddenPaths: readonly string[];
  /** Words that may not appear anywhere in the package, compared without regard to case. */
  forbiddenTerms: readonly string[];
  /** The repository root that `forbiddenPaths` are relative to. Defaults to the package's parent. */
  root?: string;
}

export interface Violation {
  /** The file, relative to the package directory, with forward slashes. */
  file: string;
  /** The line the violation starts on; 0 for a symbolic link. */
  line: number;
  /** `import` and `link` lead into a forbidden path; `home` names a home path; `term` holds a forbidden word. */
  rule: 'import' | 'link' | 'home' | 'term';
  /** What was hit: the forbidden path, the home path or the forbidden term. */
  target: string;
  /** The text that broke the rule. */
  text: string;
}

/** Absolute home paths on Linux, macOS and Windows, as paths or file URLs, and the tilde-slash prefix. Not inside a longer path. */
const HOME_PATH =
  /(?<![\w.~:/\\-])(?:file:\/\/\/(?:home|Users)\/[^\s'"`/]+|\/home\/[^\s'"`/]+|\/Users\/[^\s'"`/]+|[A-Za-z]:\\Users\\[^\s'"`\\]+|~\/)/g;

const CODE_FILE = /\.(?:[cm]?[jt]s|tsx|jsx)$/;

/**
 * Module specifiers in `import … from`, `export … from`, side-effect `import`, `import()` and `require()`,
 * in any quotes and across line breaks. A template literal is read up to its first `${`.
 */
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"`])([^'"`\n]+?)(?:\1|\$\{)/g;

interface Entry {
  path: string;
  /** A symbolic link, which is reported by where it leads and never descended into. */
  link: boolean;
}

function walk(dir: string): Entry[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry): Entry[] => {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) return [{ path, link: true }];
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(path);
    return entry.isFile() ? [{ path, link: false }] : [];
  });
}

function posix(path: string): string {
  return path.split(sep).join('/');
}

/** The path with symbolic links resolved, as far up as it exists. */
function real(path: string): string {
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path ? path : join(real(parent), relative(parent, path));
}

/** The absolute path a specifier names, or undefined for a bare specifier such as `node:fs` or a package. */
function target(specifier: string, from: string): string | undefined {
  if (specifier.startsWith('file:')) {
    try {
      return fileURLToPath(specifier);
    } catch {
      return undefined;
    }
  }
  if (specifier.startsWith('.')) return resolve(dirname(from), specifier);
  return isAbsolute(specifier) ? specifier : undefined;
}

/** Checks a package directory against the boundary rules and returns every violation, in file and line order. */
export function lintBoundary(packageDir: string, options: BoundaryOptions): Violation[] {
  const pkg = resolve(packageDir);
  const root = real(resolve(options.root ?? dirname(pkg)));
  const terms = options.forbiddenTerms.map((term) => [term, term.toLowerCase()] as const);
  const violations: Violation[] = [];

  /** The most specific forbidden path that holds `path`, after following symbolic links. */
  const forbiddenPathOf = (path: string): string | undefined => {
    const inRoot = posix(relative(root, real(path)));
    return options.forbiddenPaths
      .filter((p) => inRoot === p || inRoot.startsWith(`${p}/`))
      .sort((a, b) => b.length - a.length)[0];
  };

  for (const { path, link } of walk(pkg)) {
    const file = posix(relative(pkg, path));
    if (link) {
      const hit = forbiddenPathOf(path);
      if (hit !== undefined) violations.push({ file, line: 0, rule: 'link', target: hit, text: file });
      if (!lstatSync(realpathSync(path)).isFile()) continue;
    }
    const source = readFileSync(path, 'utf8');
    source.split('\n').forEach((text, index) => {
      for (const match of text.matchAll(HOME_PATH)) {
        violations.push({ file, line: index + 1, rule: 'home', target: match[0], text: text.trim() });
      }
      const lower = text.toLowerCase();
      for (const [term, needle] of terms) {
        if (lower.includes(needle)) violations.push({ file, line: index + 1, rule: 'term', target: term, text: text.trim() });
      }
    });
    if (!CODE_FILE.test(path)) continue;
    for (const match of source.matchAll(SPECIFIER)) {
      const specifier = match[2] ?? '';
      const named = target(specifier, path);
      const hit = named === undefined ? undefined : forbiddenPathOf(named);
      if (hit === undefined) continue;
      const at = (match.index ?? 0) + match[0].indexOf(specifier);
      const line = source.slice(0, at).split('\n').length;
      violations.push({ file, line, rule: 'import', target: hit, text: specifier });
    }
  }
  return violations.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
}
