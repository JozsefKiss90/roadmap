// Compile one REZ brief into an existing agentkit task. No serving or workspace writes.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const here = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { maxBuffer: 8 * 1024 * 1024 });
const [stage, baseRef, notesFile] = process.argv.slice(2);
const { baseline, prototype: p, protected: protectedGlobs, stages } = JSON.parse(here('mutation.json'));
const limits = stages[stage];
if (!limits || !baseRef || (stage === '04') !== Boolean(notesFile)) {
  throw new Error('Usage: compile.mjs <02|03|04|05> <base-ref> [review-notes.md, required for 04 only]');
}
const base = git('rev-parse', '--verify', `${baseRef}^{commit}`).toString().trim();
git('merge-base', '--is-ancestor', baseline, base);
const blob = (ref, path) => git('show', `${ref}:${path}`);
const pathInPrototype = (file) => `${p}/${file}`;
const sphere = 'src/assets/l3-galaxy-centre';
const palette = 'src/look/palette.ts';
const original = [
  ...['sphere.ts', 'factory.ts', 'meta.ts', 'factory.test.ts'].map((name) => `${sphere}/${name}`),
  'src/look/assets/l3-galaxy-centre.ts',
].map(pathInPrototype);
original.push('.scratch/jarvis-network-panel-design/original-prototype.sha256');
const protectedHashes = {};
for (const path of original) {
  protectedHashes[path] = hash(blob(baseline, path));
  if (hash(blob(base, path)) !== protectedHashes[path]) throw new Error(`Reference drift: ${path}`);
}
for (const file of limits.seal) protectedHashes[pathInPrototype(file)] = hash(blob(base, pathInPrototype(file)));
if (stage === '05') {
  const review = blob(base, '.scratch/rez-luminous-bipyramid/issues/04-standalone-review.md').toString();
  const verdict = /^Owner verdict: (approved|rejected) ([a-f0-9]{40}) ([a-f0-9]{64})$/gm;
  const latest = [...review.matchAll(verdict)].at(-1);
  if (!latest || latest[1] !== 'approved') throw new Error('Stage 05 requires a recorded owner approval in ticket 04');
  const reviewedCommit = latest[2];
  git('merge-base', '--is-ancestor', reviewedCommit, base);
  for (const file of limits.seal) {
    const path = pathInPrototype(file);
    if (hash(blob(reviewedCommit, path)) !== protectedHashes[path]) throw new Error(`Post-approval drift: ${path}`);
  }
}

const slices = {
  '02': [[`${sphere}/sphere.ts`, 1, 65], ['src/look/rng.ts', 1, 45]],
  '03': [
    [`${sphere}/factory.ts`, 25, 55], [`${sphere}/factory.ts`, 103, 225], [`${sphere}/factory.ts`, 268, 337],
    [`${sphere}/meta.ts`, 1, 31], ['src/look/assets/l3-galaxy-centre.ts', 17, 66],
    ['src/contract.ts', 14, 75], ['src/look/blend.ts', 25, 71],
    [palette, 333, 339], [palette, 563, 569], [palette, 585, 615],
  ],
  '04': [[`${sphere}/factory.ts`, 147, 178], ['src/look/assets/l3-galaxy-centre.ts', 35, 57]],
  '05': [
    ['src/registry.ts', 30, 36], ['src/registry.ts', 145, 238], ['src/meta/compose.ts', 20, 49],
    ['src/meta/compose.ts', 100, 142], ['src/look/assets.test.ts', 18, 56],
  ],
}[stage];
const excerpts = slices.map(([file, first, last]) => {
  const lines = blob(baseline, pathInPrototype(file)).toString().split('\n').slice(first - 1, last);
  return `\n${pathInPrototype(file)}:${first}–${last} @ ${baseline}\n\`\`\`ts\n${lines.join('\n')}\n\`\`\`\n`;
});
const spec = here('spec.md');
const specSections = stage === '02' ? spec.slice(0, spec.indexOf('## Rendering')) : spec;
const notes = notesFile ? readFileSync(notesFile === '-' ? 0 : notesFile, 'utf8') : '';
if (stage === '04' && (!notes.trim() || Buffer.byteLength(notes) > 4000)) {
  throw new Error('Visual diagnosis must be nonempty and at most 4,000 bytes');
}
const brief = here(`issues/${stage}.brief.md`);
const allow = limits.write.map(pathInPrototype);
const packet = here('packet.md');
const sourceMap = packet.slice(packet.indexOf('## Context'), packet.indexOf('## Run and evaluate'));
const prompt = [
  brief, `Workspace base: ${base}. Authorized write paths (all other paths read-only):\n${allow.join('\n')}`,
  `Runner timeout ${limits.timeoutSeconds}s. Stop targets: ${limits.generatedStop} generated; ${limits.logicalInputBudget} cumulative logical input. No context-window changes.`,
  'Work in this supplied snapshot. Leave the patch in the workspace; operator reviews and commits it. Do not edit the evaluator, produce captures/builds or set approval.',
  packet.split('**Quiet checks in the agent sandbox.**')[1].split('**Budgets.**')[0],
  notes && `Reviewer visual diagnosis:\n${notes}`, specSections, sourceMap, ...excerpts,
].filter(Boolean).join('\n\n');

const paletteBefore = stage === '03' ? blob(base, pathInPrototype(palette)).toString() :
  stage === '04' ? blob(base, pathInPrototype(palette)).toString() : '';
const evaluatorInput = JSON.stringify({ stage, p, paletteBefore });
const verification = `scripts/q rez-independent -- node --input-type=module - <<'REZ_EVALUATOR'\n` +
  `const input = ${evaluatorInput};\n${here('verify.mjs')}\nREZ_EVALUATOR`;
const isIntegration = stage === '05';
const priorFiles = limits.seal.map(pathInPrototype);
const task = {
  schema_version: 3,
  task_id: `REZ${stage}`,
  category: 'N',
  task_class: `REZ bipyramid stage ${stage}`,
  source: `.scratch/rez-luminous-bipyramid/issues/${stage}.brief.md`,
  repo: 'roadmap',
  base_commit: base,
  dependencies: {
    toolchain: { node: '22.23.5', npm: '10.9.9', three: '0.187.0', playwright: '1.65.1', typescript: '5.9.3' },
    lockfile_sha256: hash(blob(base, pathInPrototype('package-lock.json'))),
    browsers: ['chromium-1255', 'chromium_headless_shell-1255'],
  },
  allowed_mutation_scope: allow,
  protected_files: { globs: protectedGlobs, sha256: protectedHashes },
  initial_state: stage === '02' ? 'Approved L3.4 v3; no candidate sampler.' : 'Previously accepted REZ increment; see brief.',
  expected_artifacts: allow,
  acceptance_criteria: brief.split('\n').filter((line) => line.startsWith('- [ ] '))
    .map((line, i) => ({ id: `REZ${stage}-AC${i + 1}`, text: line.slice(6) })),
  evaluator: {
    commands: [
      `scripts/q rez-typecheck -- npm --prefix ${p} run typecheck`,
      verification,
      ...(isIntegration ? [`scripts/q rez-unit -- npm --prefix ${p} test`] : []),
    ],
    fixture_refs: [],
  },
  human_review: stage === '04' || isIntegration
    ? { required: true, what: 'Owner verdict linked to the exact candidate and review captures, as specified in the ticket.' }
    : { required: false },
  complexity: stage === '03' ? 'M' : 'S',
  expected_context: {
    files: [...new Set([`.scratch/rez-luminous-bipyramid/spec.md`, `.scratch/rez-luminous-bipyramid/packet.md`,
      `.scratch/rez-luminous-bipyramid/issues/${stage}.brief.md`, ...slices.map(([file]) => pathInPrototype(file)), ...priorFiles])],
    approx_tokens: Math.ceil((Buffer.byteLength(prompt) + priorFiles.reduce((sum, path) =>
      sum + blob(base, path).length, 0)) / 4),
  },
  resource_envelope: { wall_clock_seconds: limits.timeoutSeconds, tokens: limits.logicalInputBudget, ram_bytes: 96 * 1024 ** 3 },
  timeout: limits.timeoutSeconds,
  failure_conditions: ['Out-of-scope change, protected drift, failed independent acceptance or budget stop before completion.'],
  prompt,
  requirement_ids: [`REZ-AC-${stage}`],
};
process.stdout.write(`${JSON.stringify(task, null, 2)}\n`);
