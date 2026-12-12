import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sample, startSampler, summariseSamples } from '../../src/collect/sampler.ts';

/** A fake /proc with two processes in group 77 and one outside it, and a fake amdgpu device. */
function fakeHost(t: { after: (fn: () => void) => void }) {
  const root = mkdtempSync(join(tmpdir(), 'agentkit-sampler-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const proc = join(root, 'proc');
  mkdirSync(proc);
  writeFileSync(join(proc, 'meminfo'), 'MemTotal:       1000 kB\nMemFree:         100 kB\nMemAvailable:    600 kB\n');
  writeFileSync(join(proc, 'stat'), 'cpu  10 0 20 60 10 0 0 0 0 0\ncpu0 1 0 2 6 1 0 0 0 0 0\n');
  const processes: [string, number, number][] = [['100', 77, 200], ['101', 77, 300], ['102', 5, 999]];
  for (const [pid, pgrp, rssKb] of processes) {
    mkdirSync(join(proc, pid));
    // comm may hold spaces and parentheses; fields after it: state ppid pgrp ...
    writeFileSync(join(proc, pid, 'stat'), `${pid} (node (x) y) S 1 ${pgrp} ${pgrp} 0\n`);
    writeFileSync(join(proc, pid, 'status'), `Name:\tnode\nVmRSS:\t   ${rssKb} kB\n`);
  }
  const gpu = join(root, 'device');
  mkdirSync(join(gpu, 'hwmon', 'hwmon3'), { recursive: true });
  writeFileSync(join(gpu, 'mem_info_vram_used'), '4096\n');
  writeFileSync(join(gpu, 'mem_info_vram_total'), '16384\n');
  writeFileSync(join(gpu, 'mem_info_gtt_used'), '512\n');
  writeFileSync(join(gpu, 'hwmon', 'hwmon3', 'power1_average'), '45000000\n');
  return { root, proc, gpu };
}

test('a sample reads memory, the process group RSS, the GPU and the CPU counters', (t) => {
  const host = fakeHost(t);
  assert.deepEqual(sample({ proc: host.proc, pgid: 77, gpuDevice: host.gpu }, 0), {
    t_ms: 0,
    mem_total_bytes: 1000 * 1024,
    mem_available_bytes: 600 * 1024,
    rss_bytes: 500 * 1024, // 200 + 300 kB, not the process outside the group
    cpu_busy: 30, // user + system; idle 60 and iowait 10 excluded
    cpu_total: 100,
    vram_used_bytes: 4096,
    vram_total_bytes: 16384,
    gtt_used_bytes: 512,
    gpu_power_w: 45,
  });
});

test('the sampler writes one line at start and one at stop, and its file summarises', (t) => {
  const host = fakeHost(t);
  const file = join(host.root, 'samples.jsonl');
  const sampler = startSampler({ file, proc: host.proc, pgid: 77, gpuDevice: host.gpu, intervalMs: 60_000 });
  sampler.stop();
  sampler.stop();
  const lines = readFileSync(file, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  const summary = summariseSamples(`${readFileSync(file, 'utf8')}{"cut short`);
  assert.equal(summary.samples, 2);
  assert.equal(summary.peak_ram_bytes, 400 * 1024);
  assert.equal(summary.peak_vram_bytes, 4096);
  assert.equal(summary.peak_rss_bytes, 500 * 1024);
  assert.equal(summary.first_free_vram_bytes, 16384 - 4096);
  assert.equal(summary.cpu_percent, null); // the counters did not move
});

test('without a GPU device or a process group, those fields are absent or null', (t) => {
  const host = fakeHost(t);
  const s = sample({ proc: host.proc }, 5);
  assert.equal(s.rss_bytes, null);
  assert.equal('vram_used_bytes' in s, false);
  assert.equal(summariseSamples(JSON.stringify(s)).energy_j, null);
});
