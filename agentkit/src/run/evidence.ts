/**
 * Evidence files shared by the selftest, the runner and the evaluator: sha256 digests and the
 * evidence manifest (schema/manifest.schema.json) committed in place of raw output.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export interface ManifestFile {
  path: string;
  size: number;
  sha256: string;
}

export const sha256 = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

/**
 * Every regular file under `root`, sorted, with paths relative to `base` (default: `root`) in forward
 * slashes. Symbolic links are listed by their target's text, never followed. `skip` prunes paths.
 */
export function listFiles(root: string, options: { base?: string; skip?: (rel: string) => boolean } = {}): ManifestFile[] {
  const base = options.base ?? root;
  const files: ManifestFile[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const path = join(dir, entry.name);
      const rel = relative(base, path).split(sep).join('/');
      if (options.skip?.(rel)) continue;
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        const bytes = readFileSync(path);
        files.push({ path: rel, size: bytes.length, sha256: sha256(bytes) });
      } else if (entry.isSymbolicLink()) {
        files.push({ path: rel, size: 0, sha256: sha256(`symlink:${readlinkSync(path)}`) });
      }
    }
  };
  walk(root);
  return files;
}

/** Write `dir/manifest.json` listing every file under the given subfolders of `dir` that exist. */
export function writeManifest(dir: string, subfolders: string[], description: string): void {
  const files = subfolders.filter((f) => existsSync(join(dir, f))).flatMap((f) => listFiles(join(dir, f), { base: dir }));
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify({ schema_version: 1, description, files }, null, 2)}\n`);
}
