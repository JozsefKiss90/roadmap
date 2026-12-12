/**
 * The resource sampler (T-MET-2; M20, M21, M25).
 *
 * Every half second, while the agent runs, one JSON line goes to raw/samples.jsonl: system
 * MemTotal and MemAvailable, the agent process group's summed RSS, the GPU's VRAM and GTT in use and
 * its power draw (amdgpu sysfs, when a device directory is configured), and the CPU's busy and total
 * jiffies. It reads only /proc and sysfs on the host, so it adds no model tokens (TOK-NFR-04). The
 * collector reads the file after the run; `summariseSamples` is deterministic.
 */
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Sample {
  t_ms: number;
  mem_total_bytes: number | null;
  mem_available_bytes: number | null;
  rss_bytes: number | null;
  vram_used_bytes?: number | null;
  vram_total_bytes?: number | null;
  gtt_used_bytes?: number | null;
  gpu_power_w?: number | null;
  cpu_busy: number | null;
  cpu_total: number | null;
}

export interface SamplerOptions {
  /** The JSONL file samples are appended to. */
  file: string;
  intervalMs?: number;
  /** The agent's process group, whose RSS is summed. */
  pgid?: number | null;
  /** The GPU's sysfs device directory (with mem_info_vram_used and hwmon/). */
  gpuDevice?: string | null;
  /** For tests: the /proc to read. */
  proc?: string;
}

const readText = (file: string): string | null => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

const readNumber = (file: string): number | null => {
  const text = readText(file);
  const n = text === null ? NaN : Number(text.trim());
  return Number.isFinite(n) ? n : null;
};

function meminfo(proc: string): { total: number | null; available: number | null } {
  const text = readText(join(proc, 'meminfo')) ?? '';
  const field = (name: string) => {
    const match = new RegExp(`^${name}:\\s+(\\d+) kB$`, 'm').exec(text);
    return match ? Number(match[1]) * 1024 : null;
  };
  return { total: field('MemTotal'), available: field('MemAvailable') };
}

function cpu(proc: string): { busy: number | null; total: number | null } {
  const line = (readText(join(proc, 'stat')) ?? '').split('\n')[0] ?? '';
  const fields = line.trim().split(/\s+/).slice(1).map(Number);
  if (!line.startsWith('cpu ') || fields.length < 4 || fields.some((f) => !Number.isFinite(f))) return { busy: null, total: null };
  const total = fields.slice(0, 8).reduce((a, b) => a + b, 0);
  const idle = (fields[3] ?? 0) + (fields[4] ?? 0);
  return { busy: total - idle, total };
}

/** The summed VmRSS of every process in group `pgid`. */
function groupRss(proc: string, pgid: number): number | null {
  let total = 0;
  let found = false;
  for (const entry of readdirSync(proc)) {
    if (!/^\d+$/.test(entry)) continue;
    const stat = readText(join(proc, entry, 'stat'));
    if (stat === null) continue;
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    if (Number(fields[2]) !== pgid) continue;
    const rss = /^VmRSS:\s+(\d+) kB$/m.exec(readText(join(proc, entry, 'status')) ?? '');
    if (rss) {
      total += Number(rss[1]) * 1024;
      found = true;
    }
  }
  return found ? total : null;
}

function gpuPower(device: string): number | null {
  const hwmon = join(device, 'hwmon');
  if (!existsSync(hwmon)) return null;
  for (const dir of readdirSync(hwmon).sort()) {
    for (const name of ['power1_average', 'power1_input']) {
      const microwatts = readNumber(join(hwmon, dir, name));
      if (microwatts !== null) return microwatts / 1e6;
    }
  }
  return null;
}

/** Take one sample now. */
export function sample(options: Omit<SamplerOptions, 'file' | 'intervalMs'>, tMs: number): Sample {
  const proc = options.proc ?? '/proc';
  const mem = meminfo(proc);
  const c = cpu(proc);
  const s: Sample = {
    t_ms: tMs,
    mem_total_bytes: mem.total,
    mem_available_bytes: mem.available,
    rss_bytes: typeof options.pgid === 'number' ? groupRss(proc, options.pgid) : null,
    cpu_busy: c.busy,
    cpu_total: c.total,
  };
  if (options.gpuDevice) {
    s.vram_used_bytes = readNumber(join(options.gpuDevice, 'mem_info_vram_used'));
    s.vram_total_bytes = readNumber(join(options.gpuDevice, 'mem_info_vram_total'));
    s.gtt_used_bytes = readNumber(join(options.gpuDevice, 'mem_info_gtt_used'));
    s.gpu_power_w = gpuPower(options.gpuDevice);
  }
  return s;
}

/** Start sampling at once and every `intervalMs` (default 500). `stop()` takes a last sample and ends it. */
export function startSampler(options: SamplerOptions): { stop: () => void } {
  const started = Date.now();
  const write = () => appendFileSync(options.file, `${JSON.stringify(sample(options, Date.now() - started))}\n`);
  write();
  const timer = setInterval(write, options.intervalMs ?? 500);
  timer.unref();
  let stopped = false;
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      write();
    },
  };
}

export interface SampleSummary {
  samples: number;
  peak_ram_bytes: number | null;
  peak_vram_bytes: number | null;
  peak_rss_bytes: number | null;
  /** The CPU's busy share over the whole sampled span, in percent. */
  cpu_percent: number | null;
  /** GPU power integrated over time (trapezoids between samples), in joules. */
  energy_j: number | null;
  first_free_vram_bytes: number | null;
}

/** Summarise samples.jsonl. Lines that do not parse are skipped. */
export function summariseSamples(text: string): SampleSummary {
  const samples: Sample[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    try {
      samples.push(JSON.parse(line) as Sample);
    } catch {
      // A line cut short by a kill is not a sample.
    }
  }
  const peak = (values: (number | null | undefined)[]) => {
    const known = values.filter((v): v is number => typeof v === 'number');
    return known.length ? Math.max(...known) : null;
  };
  const withCpu = samples.filter((s) => s.cpu_busy !== null && s.cpu_total !== null);
  const first = withCpu[0];
  const last = withCpu[withCpu.length - 1];
  const span = first && last ? (last.cpu_total as number) - (first.cpu_total as number) : 0;
  let energy: number | null = null;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1] as Sample;
    const b = samples[i] as Sample;
    if (typeof a.gpu_power_w !== 'number' || typeof b.gpu_power_w !== 'number') continue;
    energy = (energy ?? 0) + ((b.t_ms - a.t_ms) / 1000) * ((a.gpu_power_w + b.gpu_power_w) / 2);
  }
  const s0 = samples[0];
  return {
    samples: samples.length,
    peak_ram_bytes: peak(samples.map((s) => (s.mem_total_bytes !== null && s.mem_available_bytes !== null ? s.mem_total_bytes - s.mem_available_bytes : null))),
    peak_vram_bytes: peak(samples.map((s) => s.vram_used_bytes)),
    peak_rss_bytes: peak(samples.map((s) => s.rss_bytes)),
    cpu_percent: span > 0 ? Math.round((((last as Sample).cpu_busy as number) - ((first as Sample).cpu_busy as number)) / span * 1000) / 10 : null,
    energy_j: energy === null ? null : Math.round(energy * 1000) / 1000,
    first_free_vram_bytes: s0 && typeof s0.vram_total_bytes === 'number' && typeof s0.vram_used_bytes === 'number' ? s0.vram_total_bytes - s0.vram_used_bytes : null,
  };
}
