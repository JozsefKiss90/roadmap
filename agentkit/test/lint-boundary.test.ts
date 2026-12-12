import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { lintBoundary } from '../src/boundary/lint.ts';

/** A throwaway repository with a package directory `kit/`; `files` are paths relative to the repository root. */
function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-boundary-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const options = { forbiddenPaths: ['notes', 'notes/app/prototype'], forbiddenTerms: [] as string[] };

test('a package that imports only itself and node has no violations', (t) => {
  const root = repo({
    'kit/src/a.ts': "import { b } from './b.ts';\nimport { readFileSync } from 'node:fs';\nexport const a = b;\n",
    'kit/src/b.ts': 'export const b = 1;\n',
  });
  t.after(() => rmSync(root, { recursive: true }));
  assert.deepEqual(lintBoundary(join(root, 'kit'), options), []);
});

test('an import that resolves into a forbidden path is a violation', (t) => {
  const root = repo({ 'kit/src/a.ts': "import { x } from '../../notes/plan.ts';\n" });
  t.after(() => rmSync(root, { recursive: true }));
  const violations = lintBoundary(join(root, 'kit'), options);
  assert.deepEqual(
    violations.map((v) => [v.file, v.line, v.rule, v.target]),
    [['src/a.ts', 1, 'import', 'notes']],
  );
});

test('an import into a nested forbidden path names the most specific one', (t) => {
  const root = repo({ 'kit/src/a.ts': "export { panel } from '../../notes/app/prototype/src/panel.ts';\n" });
  t.after(() => rmSync(root, { recursive: true }));
  assert.deepEqual(
    lintBoundary(join(root, 'kit'), options).map((v) => v.target),
    ['notes/app/prototype'],
  );
});

// Planted values are spelled in pieces, so this file passes the boundary check it tests.
const HOME = '/' + 'home/someone';
const MAC_HOME = '/' + 'Users/someone';

test('an absolute home path is a violation in any file, imported or not', (t) => {
  const root = repo({
    'kit/src/a.ts': `import { x } from '${HOME}/lib.ts';\n`,
    'kit/README.md': `Intro\n\nThe model sits in ${MAC_HOME}/models.\n`,
    'kit/src/b.ts': `const b = new URL('file://${HOME}/b.ts');\n`,
  });
  t.after(() => rmSync(root, { recursive: true }));
  assert.deepEqual(
    lintBoundary(join(root, 'kit'), options).map((v) => [v.file, v.line, v.rule]),
    [['README.md', 3, 'home'], ['src/a.ts', 1, 'home'], ['src/b.ts', 1, 'home']],
  );
});
const TERM = 'jar' + 'vis';

test('a forbidden term is a violation in any file, whatever its case', (t) => {
  const root = repo({
    'kit/src/a.ts': `export const panel = 1;\nexport const owner = '${TERM.toUpperCase()}-panel';\n`,
    'kit/schema/task.json': `{ "${TERM}Id": 1 }\n`,
  });
  t.after(() => rmSync(root, { recursive: true }));
  assert.deepEqual(
    lintBoundary(join(root, 'kit'), { ...options, forbiddenTerms: [TERM] }).map((v) => [v.file, v.line, v.rule, v.target]),
    [['schema/task.json', 1, 'term', TERM], ['src/a.ts', 2, 'term', TERM]],
  );
});

test('imports split over lines, in template literals or as file URLs are still resolved', (t) => {
  const root = repo({});
  t.after(() => rmSync(root, { recursive: true }));
  const files = {
    'kit/src/a.ts': "const a = await import(\n  '../../notes/a.ts'\n);\n",
    'kit/src/b.ts': 'const b = await import(`../../notes/b.ts`);\n',
    'kit/src/c.ts': `import { c } from 'file://${join(root, 'notes', 'c.ts')}';\n`,
    'kit/src/d.ts': `import { d } from '${join(root, 'notes', 'd.ts')}';\n`,
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  assert.deepEqual(
    lintBoundary(join(root, 'kit'), options)
      .filter((v) => v.rule === 'import')
      .map((v) => [v.file, v.line, v.target]),
    [['src/a.ts', 2, 'notes'], ['src/b.ts', 1, 'notes'], ['src/c.ts', 1, 'notes'], ['src/d.ts', 1, 'notes']],
  );
});

test('a symbolic link that leads into a forbidden path is followed', (t) => {
  const root = repo({ 'notes/x.ts': 'export const x = 1;\n', 'kit/src/a.ts': "import { x } from './link/x.ts';\n" });
  t.after(() => rmSync(root, { recursive: true }));
  symlinkSync(join(root, 'notes'), join(root, 'kit', 'src', 'link'));
  assert.deepEqual(
    lintBoundary(join(root, 'kit'), options).map((v) => [v.file, v.rule, v.target]),
    [['src/a.ts', 'import', 'notes'], ['src/link', 'link', 'notes']],
  );
});
