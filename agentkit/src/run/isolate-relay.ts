/**
 * Runs inside the sandbox, before the real command. The sandbox has its own network namespace with
 * only a loopback interface, so the host's permitted endpoints are not there. For each
 * `--forward <port>=<socket>`, this listens on 127.0.0.1:<port> inside the sandbox and passes each
 * connection to a Unix socket that the host side (isolate-selftest.ts, later the runner) bound in
 * and forwards to the real endpoint. Nothing else crosses.
 *
 *   node isolate-relay.ts [--forward <port>=<socket>]... [--report] -- <command> [args...]
 *
 * It exits with the command's status. With --report it first prints `agentkit-exit=<status>`, so
 * the caller can tell the command's own failure from a sandbox that never started.
 */
import { spawn } from 'node:child_process';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { constants } from 'node:os';

function parse(argv: string[]) {
  const forwards: { port: number; socket: string }[] = [];
  let report = false;
  let i = 0;
  for (; i < argv.length && argv[i] !== '--'; i++) {
    if (argv[i] === '--report') report = true;
    else if (argv[i] === '--forward') {
      const match = /^(\d+)=(.+)$/.exec(argv[++i] ?? '');
      if (!match) throw new Error(`bad --forward ${argv[i]}`);
      forwards.push({ port: Number(match[1]), socket: match[2] as string });
    } else throw new Error(`unknown relay argument ${argv[i]}`);
  }
  const command = argv.slice(i + 1);
  if (command.length === 0) throw new Error('relay: no command');
  return { forwards, report, command };
}

/** Every open connection, so none keeps the relay alive after the command exits. */
const open = new Set<Socket>();

function forward(port: number, socket: string): Promise<Server> {
  const server = createServer((client) => {
    const upstream = connect(socket);
    for (const s of [client, upstream]) {
      open.add(s);
      s.on('close', () => open.delete(s));
    }
    client.pipe(upstream).pipe(client);
    client.on('error', () => upstream.destroy());
    upstream.on('error', () => client.destroy());
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => done(server));
  });
}

const { forwards, report, command } = parse(process.argv.slice(2));
const servers = await Promise.all(forwards.map((f) => forward(f.port, f.socket)));
const child = spawn(command[0] as string, command.slice(1), { stdio: 'inherit' });
const finish = (status: number) => {
  for (const s of servers) s.close();
  for (const s of open) s.destroy();
  if (report) process.stdout.write(`agentkit-exit=${status}\n`);
  // Not process.exit: that can drop the report line while the pipe is still draining.
  process.exitCode = status;
};
child.on('error', (error) => {
  process.stderr.write(`relay: cannot run ${command[0]}: ${error.message}\n`);
  finish(127);
});
child.on('exit', (code, signal) => finish(code ?? 128 + (signal ? (constants.signals[signal] ?? 0) : 0)));
