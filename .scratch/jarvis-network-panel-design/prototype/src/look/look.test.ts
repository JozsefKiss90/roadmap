import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { look, PALETTE } from './index.ts';

const prototypeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx|css|html|mjs|js)$/.test(name) && !/\.test\.ts$/.test(name) ? [full] : [];
  });
}

test('both themes name the same colours', () => {
  assert.deepEqual(Object.keys(PALETTE.light).sort(), Object.keys(PALETTE.dark).sort());
});

test('a colour the look does not name is refused', () => {
  assert.throws(() => look.colour('dark', 'noSuchColour'), /names no colour/);
  assert.equal(look.colour('dark', 'voidDeep').getHexString(), PALETTE.dark.voidDeep.slice(1).toLowerCase());
});

test('colours are named only in src/look/', () => {
  const lookDir = path.join(prototypeDir, 'src', 'look');
  const colourLiteral = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\b(?:rgba?|hsla?)\(|\b0x[0-9a-fA-F]{6}\b/;
  const versionsDir = path.join(prototypeDir, 'layout', 'versions'); // built Jarvis layout versions (ticket 20): the original's own CSS, inlined
  const candidatesDir = path.join(prototypeDir, 'layout', 'candidates'); // built review candidates (ticket 21): the same
  const offenders = ['src', 'pages', 'scripts', 'layout']
    .flatMap((dir) => sources(path.join(prototypeDir, dir)))
    .filter((file) => !file.startsWith(lookDir + path.sep) && !file.startsWith(versionsDir + path.sep) && !file.startsWith(candidatesDir + path.sep))
    .flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, at: `${path.relative(prototypeDir, file)}:${i + 1}` }))
        .filter(({ line }) => colourLiteral.test(line.replace(/\/\/.*$/, '')))
        .map(({ at, line }) => `${at}: ${line.trim()}`),
    );
  assert.deepEqual(offenders, []);
});

test('asset factories import no React and touch no DOM', () => {
  const assetsDir = path.join(prototypeDir, 'src', 'assets');
  const forbidden = /from ['"](react|react-dom|@react-three\/[\w-]+)(\/[^'"]*)?['"]|\b(document|window|navigator|matchMedia|requestAnimationFrame)\b/;
  const offenders = sources(assetsDir).flatMap((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .map((line, i) => ({ line: line.replace(/\/\/.*$|^\s*\*.*$/, ''), at: `${path.relative(prototypeDir, file)}:${i + 1}` }))
      .filter(({ line }) => forbidden.test(line))
      .map(({ at }) => at),
  );
  assert.deepEqual(offenders, []);
});
