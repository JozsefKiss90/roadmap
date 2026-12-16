import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { check, effort, git, hash, mutation, pins, quiet, root } from './profile.mjs';

export function compile(stage, base, variant, diagnosis, correction = '') {
  const limits = mutation.stages[stage];
  check(limits && isDeepStrictEqual(limits, pins().stages[stage]), 'stage drift');
  const args = [join(effort, 'compile.mjs'), stage, base];
  if (stage === '04') args.push('-');
  const task = JSON.parse(execFileSync(process.execPath, args, { cwd: root, input: diagnosis ?? '', maxBuffer: 8 << 20 }));
  const p = mutation.prototype;
  check(task.base_commit === base && task.timeout === limits.timeoutSeconds &&
    task.resource_envelope.tokens === limits.logicalInputBudget &&
    isDeepStrictEqual(task.allowed_mutation_scope, limits.write.map(path => `${p}/${path}`)) &&
    task.prompt.includes(`${limits.generatedStop} generated; ${limits.logicalInputBudget} cumulative`), 'packet drift');
  const instructions = git('show', `${base}:AGENTS.md`);
  const ranges = [];
  const compact = !['A', 'B'].includes(variant);
  if (compact) {
    const text = name => readFileSync(join(effort, name), 'utf8');
    let brief = text(`issues/${stage}.brief.md`);
    const spec = text('spec.md');
    const excerpt = (path, start, end) => {
      const file = `${p}/src/${path}`;
      const lines = git('show', `${base}:${file}`).split('\n').slice(start - 1, end);
      ranges.push({ file, start, lines });
      return `${file}:${start}-${end} @ ${base} sha256:${hash(lines.join('\n'))}\n${lines.join('\n')}`;
    };
    const map = [];
    if (stage === '03') {
      brief = brief.replace(/## 4\. Required context[^]*?(?=## 5\.)/, '');
      map.push('First implement factory.ts consuming the sealed sampler with geometry and lifecycle. Then shaders, look, metadata and palette. Never change bipyramid.ts.',
        excerpt('assets/l3-rez-bipyramid/bipyramid.ts', 11, 22),
        excerpt('assets/l3-rez-bipyramid/bipyramid.ts', 110, 110),
        excerpt('assets/l3-galaxy-centre/factory.ts', 25, 55),
        excerpt('assets/l3-galaxy-centre/factory.ts', 262, 337),
        excerpt('look/assets/l3-galaxy-centre.ts', 17, 66),
        'Next if needed: sphere factory 103–225, meta 1–31, contract 14–75, blend 25–71. Palette insertion ranges only: 333–339, 563–569, 585–615.');
    }
    task.prompt = [brief, `Base ${base}; only edit:\n${task.allowed_mutation_scope.join('\n')}`,
      `Ceilings: ${limits.generatedStop} generated, ${limits.logicalInputBudget} cumulative input, ${task.timeout}s.`,
      diagnosis, stage === '02' ? spec.split('## Rendering')[0] : spec.slice(spec.indexOf('## Rendering')),
      ...map].filter(Boolean).join('\n\n');
    check(task.acceptance_criteria.every(c => task.prompt.includes(c.text)), 'lost acceptance predicate');
  }
  task.prompt = [instructions, task.prompt, correction,
    `Automated sandbox: this packet supplies the ticket and repository instructions. Use shell only for graphify query "words" --budget 300 and ${quiet} (scripts/q typecheck). Use read with offset/limit (max 200). Edit only permitted files. No approval or commits.`,
    variant !== 'A' && 'After six reads or half input, implement immediately or state one precise blocker.'].filter(Boolean).join('\n\n');
  task.expected_context.approx_tokens = Math.ceil(Buffer.byteLength(task.prompt) / 4);
  return { task, ranges, instructions };
}
