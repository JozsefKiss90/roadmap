import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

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
  line: number;
  rule: 'import' | 'home' | 'term';
  /** What was hit: the forbidden path, the home path or the forbidden term. */
  target: string;
  /** The text that broke the rule. */
  text: string;
}

/** Absolute home paths on Linux, macOS and Windows, and the tilde-slash prefix. Not when part of a longer path or a URL. */
const HOME = /(?<![\w.~:/\\-])(?:\/home\/[^\s'"`/]+|\/Users\/[^\s'"`/]+|[A-Za-z]:\\Users\\[^\s'"`\\]+|~\/)/g;

const CODE = /\.(?:[cm]?[jt]s|tsx|jsx)$/;

/** Module specifiers in `import … from`, `export … from`, side-effect `import`, `import()` and `require()`. */
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"\n]+)\1/g;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(path);
    return entry.isFile() ? [path] : [];
  });
}

function posix(path: string): string {
  return path.split(sep).join('/');
}

/** Checks a package directory against the boundary rules and returns every violation, in file and line order. */
export function lintBoundary(packageDir: string, options: BoundaryOptions): Violation[] {
  const pkg = resolve(packageDir);
  const root = resolve(options.root ?? dirname(pkg));
  const terms = options.forbiddenTerms.map((term) => [term, term.toLowerCase()] as const);
  const violations: Violation[] = [];
  for (const path of files(pkg).sort()) {
    const file = posix(relative(pkg, path));
    const code = CODE.test(path);
    readFileSync(path, 'utf8').split('\n').forEach((text, index) => {
      for (const match of text.matchAll(HOME)) {
        violations.push({ file, line: index + 1, rule: 'home', target: match[0], text: text.trim() });
      }
      const lower = text.toLowerCase();
      for (const [term, needle] of terms) {
        if (lower.includes(needle)) violations.push({ file, line: index + 1, rule: 'term', target: term, text: text.trim() });
      }
      if (!code) return;
      for (const match of text.matchAll(SPECIFIER)) {
        const specifier = match[2] ?? '';
        if (!specifier.startsWith('.')) continue;
        const target = posix(relative(root, resolve(dirname(path), specifier)));
        const hit = options.forbiddenPaths
          .filter((p) => target === p || target.startsWith(`${p}/`))
          .sort((a, b) => b.length - a.length)[0];
        if (hit !== undefined) violations.push({ file, line: index + 1, rule: 'import', target: hit, text: specifier });
      }
    });
  }
  return violations;
}
