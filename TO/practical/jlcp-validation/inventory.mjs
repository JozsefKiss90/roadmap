// Read-only protection evidence. Never follow asset symlinks or consult gitignore.
import { createHash } from 'node:crypto';
import { constants, closeSync, fstatSync, lstatSync, openSync, readlinkSync, readSync, readdirSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

export const digest = value => createHash('sha256').update(value).digest('hex');
export const within = (path, parent) => path === parent || path.startsWith(parent.endsWith(sep) ? parent : parent + sep);
const stamp = stat => [stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeNs, stat.ctimeNs].join(':');

export function inventory(directory) {
  const root = resolve(directory);
  if (realpathSync(root) !== root || !lstatSync(root).isDirectory()) throw new Error('protection root must be a physical directory');
  const entries = [];
  function visit(path) {
    const before = lstatSync(path, { bigint: true });
    const entry = { path: relative(root, path) || '.', mode: Number(before.mode & 0o7777n) };
    if (before.isSymbolicLink()) {
      entries.push({ ...entry, type: 'symlink', target: readlinkSync(path) });
    } else if (before.isDirectory()) {
      entries.push({ ...entry, type: 'directory' });
      for (const name of readdirSync(path).sort()) visit(join(path, name));
    } else if (before.isFile()) {
      const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        if (stamp(fstatSync(fd, { bigint: true })) !== stamp(before)) throw new Error('inventory changed while opening');
        const hash = createHash('sha256'), buffer = Buffer.alloc(1024 * 1024);
        let length;
        while ((length = readSync(fd, buffer, 0, buffer.length, null))) hash.update(buffer.subarray(0, length));
        if (stamp(fstatSync(fd, { bigint: true })) !== stamp(before)) throw new Error('inventory changed while hashing');
        entries.push({ ...entry, type: 'file', bytes: String(before.size), sha256: hash.digest('hex') });
      } finally {
        closeSync(fd);
      }
    } else throw new Error('unsupported protected file type');
    if (stamp(lstatSync(path, { bigint: true })) !== stamp(before)) throw new Error('inventory changed during traversal');
  }
  visit(root);
  return { root, entries, sha256: digest(JSON.stringify(entries)) };
}

export function unchanged(before, after) {
  if (!isDeepStrictEqual(before, after)) throw new Error('protected inventory changed');
}

// Resolve existing ancestors too: lexical checks alone miss symlinked destinations.
export function physical(path) {
  if (!isAbsolute(path)) throw new Error('layout paths must be absolute');
  let base = resolve(path);
  const suffix = [];
  while (true) {
    try { return resolve(realpathSync(base), ...suffix); } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      // A dangling symlink must not be interpreted as a safe new directory.
      try {
        if (lstatSync(base).isSymbolicLink()) throw new Error('dangling layout symlink');
      } catch (statError) {
        if (statError.code !== 'ENOENT') throw statError;
      }
      const parent = resolve(base, '..');
      if (parent === base) throw error;
      suffix.unshift(relative(parent, base));
      base = parent;
    }
  }
}

export function auditLayout({ controller, workspace, home, evidence, siblings = [], readOnlySources = [], protectedRoots }) {
  const denied = [controller, ...protectedRoots, ...siblings].map(physical);
  const privatePaths = [workspace, home, evidence].map(physical);
  for (let i = 0; i < privatePaths.length; i++) {
    const path = privatePaths[i];
    for (const other of [...denied, ...privatePaths.slice(i + 1)]) {
      if (within(path, other) || within(other, path)) throw new Error('isolation paths overlap');
    }
  }
  for (const source of readOnlySources.map(physical)) {
    for (const other of [...denied, ...privatePaths]) {
      if (within(source, other) || within(other, source)) throw new Error('read-only mount exposes isolated paths');
    }
  }
  return { status: 'pass', workspace: privatePaths[0], home: privatePaths[1], evidence: privatePaths[2] };
}
