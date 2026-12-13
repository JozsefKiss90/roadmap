#!/usr/bin/env node
/**
 * The per-arm profile mechanism (T-OCO-1: OCO-03, OCO-04, OCO-NFR-01).
 *
 * An arm is one folder, `TO/profiles/<arm>/`, and deleting the folder deletes the arm. It holds:
 *
 *   profile.json   the hand-written inputs of the manifest (arm id, parent, mechanisms, pinned tools,
 *                  prefix tools, environment, the measured fixed prefix, requirement ids)
 *   arm.json       the runner's arm (agentkit/schema/arm.schema.json); its profile source must be `home`
 *   home/          copied whole into the run's private home: `home/.config/opencode/` is the OpenCode
 *                  configuration and `home/prefix/` the arm's own installs (OCO-04), so the runner's
 *                  profile sha256, and with it the PF record's, covers every installed byte
 *   manifest.json  written by this script, never by hand: the inputs plus the profile sha256 the runner
 *                  will record, every file of the folder with its sha256, and the tree's sha256
 *
 * Third-party tools are installed only under `home/prefix/` (never with -g, into the user's npm or cargo
 * home, or into ~/.config), each pinned in profile.json `prefix_tools` with its sha256, after TOK-SEC-05
 * admission. The arm's command puts `$RUN_HOME/prefix/bin` first on PATH.
 *
 *   node TO/profiles/profile.mjs manifest <arm-dir>   write <arm-dir>/manifest.json
 *   node TO/profiles/profile.mjs check <arm-dir>      exit 1 if manifest.json is not what `manifest` would
 *                                                     write, a prefix tool's bytes differ from its pin, or
 *                                                     (with --host) a host tool's binary differs from its pin
 *
 * The manifest depends only on the folder's content, never on time, place or the host, so deleting the
 * folder and recreating it gives the same manifest, byte for byte (OCO-NFR-01).
 */
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { listFiles, sha256 } from '../../agentkit/src/run/evidence.ts';

const MANIFEST = 'manifest.json';
const SOURCE = 'home';
const PREFIX = 'home/prefix';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The manifest `dir` should hold, from its inputs and its files alone. */
export function buildManifest(dir) {
  const inputs = readJson(join(dir, 'profile.json'));
  const arm = readJson(join(dir, 'arm.json'));
  if (arm.id !== inputs.arm_id) throw new Error(`arm.json id ${arm.id} is not profile.json arm_id ${inputs.arm_id}`);
  if (arm.profile?.source !== SOURCE) throw new Error(`arm.json profile.source must be "${SOURCE}" (the run home's copy)`);
  // Exactly what the runner records as profile_sha256 (agentkit/src/run/runner.ts) and PF admission compares.
  const profileSha = sha256(JSON.stringify(listFiles(join(dir, SOURCE))));
  const files = listFiles(dir).filter((f) => f.path !== MANIFEST);
  return {
    schema_version: 1,
    arm_id: inputs.arm_id,
    parent_manifest: inputs.parent_manifest ?? null,
    description: inputs.description,
    mechanisms: inputs.mechanisms,
    tools: inputs.tools,
    install_prefix: PREFIX,
    prefix_tools: inputs.prefix_tools ?? [],
    environment: inputs.environment,
    profile: { source: SOURCE, target: arm.profile.target, sha256: profileSha },
    fixed_prefix: inputs.fixed_prefix ?? null,
    requirement_ids: inputs.requirement_ids,
    files,
    tree_sha256: sha256(JSON.stringify(files)),
  };
}

const text = (manifest) => `${JSON.stringify(manifest, null, 2)}\n`;

/** Every problem with `dir` as it stands: a stale manifest, a prefix tool or (with host) a host tool off its pin. */
export function checkProfile(dir, { host = false } = {}) {
  const problems = [];
  const want = text(buildManifest(dir));
  const path = join(dir, MANIFEST);
  if (!existsSync(path)) problems.push(`${MANIFEST} is missing`);
  else if (readFileSync(path, 'utf8') !== want) problems.push(`${MANIFEST} is not what \`profile.mjs manifest\` writes: rebuild it`);
  const manifest = JSON.parse(want);
  for (const tool of manifest.prefix_tools) {
    const file = join(dir, PREFIX, tool.path);
    if (!existsSync(file)) problems.push(`prefix tool ${tool.name}: ${PREFIX}/${tool.path} is missing`);
    else if (sha256(readFileSync(file)) !== tool.sha256) problems.push(`prefix tool ${tool.name}: ${PREFIX}/${tool.path} differs from its pinned sha256`);
  }
  if (host) {
    for (const tool of manifest.tools) {
      if (!tool.path) {
        problems.push(`host tool ${tool.name}: no path, so its pinned sha256 cannot be checked`);
        continue;
      }
      const file = tool.path.replace(/^~(?=\/)/, process.env.HOME ?? '~');
      if (!existsSync(file)) problems.push(`host tool ${tool.name}: ${tool.path} is missing`);
      else if (fileSha256(realpathSync(file)) !== tool.sha256) problems.push(`host tool ${tool.name}: ${tool.path} differs from its pinned sha256`);
    }
  }
  return problems;
}

/** sha256 of a file read in chunks: a host tool can be larger than one Buffer (the model is ~17 GB). */
function fileSha256(path) {
  const hash = createHash('sha256');
  const buf = Buffer.alloc(16 * 1024 * 1024);
  const fd = openSync(path, 'r');
  try {
    for (let n; (n = readSync(fd, buf, 0, buf.length, null)) > 0;) hash.update(buf.subarray(0, n));
  } finally {
    closeSync(fd);
  }
  return hash.digest('hex');
}

function main(argv) {
  const [command, dirArg, ...rest] = argv;
  if (!['manifest', 'check'].includes(command) || !dirArg) {
    console.error('usage: profile.mjs manifest|check <arm-dir> [--host]');
    return 2;
  }
  const dir = resolve(dirArg);
  if (command === 'manifest') {
    const manifest = buildManifest(dir);
    writeFileSync(join(dir, MANIFEST), text(manifest));
    console.log(`profile: wrote ${MANIFEST} for ${manifest.arm_id}, sha256 ${sha256(text(manifest))}, profile ${manifest.profile.sha256}`);
    return 0;
  }
  const problems = checkProfile(dir, { host: rest.includes('--host') });
  for (const p of problems) console.log(`FAIL ${p}`);
  const manifestSha = existsSync(join(dir, MANIFEST)) ? sha256(readFileSync(join(dir, MANIFEST))) : 'none';
  console.log(`profile: ${problems.length ? 'FAIL' : 'PASS'} (${MANIFEST} sha256 ${manifestSha})`);
  return problems.length ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main(process.argv.slice(2));
