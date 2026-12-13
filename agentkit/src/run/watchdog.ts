/**
 * Safety supervision while a run is in flight (MET-PRO-17).
 *
 * The sandbox already refuses a connection or a write outside the policy, by construction. The
 * watchdog covers what the sandbox cannot refuse: a contamination marker in the agent's output, free
 * RAM under a floor, and a model service that stops answering its health check. On the first of
 * these it reports one violation, and the runner ends the agent's process group at once and marks the
 * run. It never waits for the run boundary, and it never decides anything statistical.
 */
import { spawn } from 'node:child_process';

export interface WatchdogConfig {
  /** How often RAM is read, in milliseconds. Default 2000. */
  interval_ms?: number;
  /** End the run when the host's available RAM falls under this. Not supervised when absent. */
  ram_floor_bytes?: number;
  /** Run the health hook this often during the run and end the run when it fails. Not supervised when absent. */
  health_interval_ms?: number;
  /** Text that must never appear in the agent's output, beside the planted canary token. */
  output_markers?: string[];
}

export type SafetyCondition = 'contamination' | 'ram_floor' | 'health';

export interface SafetyStop {
  rule: 'SR-1';
  condition: SafetyCondition;
  /** What was seen. Never the marker's own text. */
  detail: string;
  at: string;
  supervised_by: 'runner_watchdog';
}

export interface WatchdogOptions {
  /** Each is a name for the detail and the text to look for. */
  markers: { name: string; text: string }[];
  ramFloorBytes?: number;
  availableRam: () => number | null;
  /** Resolves with the health hook's exit status. */
  health?: () => Promise<number | null>;
  healthIntervalMs?: number;
  intervalMs?: number;
  onViolation: (stop: SafetyStop) => void;
}

/** Start supervising. `output()` takes each chunk the agent prints; `stop()` ends the timers. Reports at most one violation. */
export function startWatchdog(options: WatchdogOptions): { output: (text: string) => void; stop: () => void } {
  let reported = false;
  let stopped = false;
  const report = (condition: SafetyCondition, detail: string) => {
    if (reported || stopped) return;
    reported = true;
    options.onViolation({ rule: 'SR-1', condition, detail, at: new Date().toISOString(), supervised_by: 'runner_watchdog' });
  };

  // A marker may arrive split over two chunks: keep the end of what was seen, one character short of the longest marker.
  const markers = options.markers.filter((m) => m.text.length > 0);
  const keep = Math.max(0, ...markers.map((m) => m.text.length)) - 1;
  let tail = '';
  const output = (text: string) => {
    if (markers.length === 0 || reported) return;
    const seen = tail + text;
    const found = markers.find((m) => seen.includes(m.text));
    if (found) report('contamination', `${found.name} appeared in the agent's output`);
    tail = keep > 0 ? seen.slice(-keep) : '';
  };

  const timers: NodeJS.Timeout[] = [];
  if (options.ramFloorBytes !== undefined) {
    const floor = options.ramFloorBytes;
    const check = () => {
      const free = options.availableRam();
      // Not known is not safe: a host that cannot say how much RAM is free fails closed.
      if (free === null) report('ram_floor', 'the available RAM could not be read');
      else if (free < floor) report('ram_floor', `${free} bytes of RAM available, under the floor of ${floor}`);
    };
    check();
    timers.push(setInterval(check, options.intervalMs ?? 2000));
  }
  if (options.health && options.healthIntervalMs !== undefined) {
    const health = options.health;
    let busy = false;
    timers.push(
      setInterval(() => {
        if (busy) return;
        busy = true;
        health().then(
          (status) => {
            busy = false;
            if (status !== 0) report('health', `the model service failed its health check during the run (exit ${status})`);
          },
          (error: Error) => {
            busy = false;
            report('health', `the health check could not be run: ${error.message}`);
          },
        );
      }, options.healthIntervalMs),
    );
  }
  return {
    output,
    stop: () => {
      stopped = true;
      for (const timer of timers) clearInterval(timer);
    },
  };
}

/** Run a hook without blocking the event loop, which the relay's forwarders share. Resolves with its exit status; null when it could not start or was killed. */
export function runHookAsync(bin: string, args: string[], cwd: string, timeoutMs = 30_000): Promise<number | null> {
  return new Promise((done) => {
    const child = spawn(bin, args, { cwd, stdio: 'ignore', timeout: timeoutMs });
    child.on('error', () => done(null));
    child.on('close', (status) => done(status));
  });
}
