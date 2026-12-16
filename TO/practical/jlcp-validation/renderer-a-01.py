"""One-shot operator envelope for the approved ticket 59 A window."""
import json
import os
from pathlib import Path
import signal
import subprocess as sp
import time

root = Path(__file__).resolve().parents[3]
state = Path.home() / '.local/state/token-optimisation/jlcp'
chain = 'renderer-a-01'
directory = state / ('chain-' + chain)
prior = state / ('window-' + chain)
evidence = prior / 'owner-resume'
override = Path(os.environ.get('XDG_RUNTIME_DIR', f'/run/user/{os.getuid()}')) / 'systemd/user/llama-qwen38.service.d/practical-probe.conf'
service = 'TO/practical/serve.sh'
guard = 'TO/practical/jlcp-validation/readiness.mjs'
clock = time.monotonic


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def active(unit):
    return sp.check_output(['systemctl', '--user', 'show', '-p', 'ActiveState', '--value', unit],
                           timeout=5, text=True).strip()


def run(*args, timeout=60):
    sp.run(args, check=True, timeout=timeout, stdout=sp.DEVNULL, stderr=sp.DEVNULL)


def supervise(start, events):
    env = dict(os.environ, JLCP_REPLAY_AUTHORISED='1')
    if not env.get('LLAMA_API_KEY', '').strip():
        env['LLAMA_API_KEY'] = (Path.home() / '.config/llama/api-key').read_text().strip()
    require(env['LLAMA_API_KEY'].strip(), 'missing credential')
    child = sp.Popen(['node', 'TO/practical/jlcp/controller.mjs', 'run', chain, 'A'],
                     env=env, start_new_session=True)
    checkpoint = directory / 'checkpoint.json'
    attempts = []
    phase, since = 'setup', start
    try:
        while child.poll() is None:
            now = clock()
            require(now - start < 7500, 'cleanup reserve reached')
            limit = {'setup': 1200, 'evaluate': 1200, 'running': 2700}[phase]
            require(now - since < limit, phase + ' ceiling reached')
            if checkpoint.exists():
                s = json.loads(checkpoint.read_text())['state']
                require(s['chain'] == chain and s['variant'] == 'A' and s['stage'] == '03'
                        and s['corrections'] <= 1, 'chain drift')
                if s['attempt'] not in attempts:
                    attempts.append(s['attempt'])
                    require(len(attempts) <= 2, 'extra attempt')
                next_phase = {'admit': 'setup', 'running': 'running', 'evaluate': 'evaluate'}.get(s['next'])
                if next_phase and next_phase != phase:
                    phase, since = next_phase, now
                    events.append([phase, s['attempt'], round(now - start, 3)])
            time.sleep(.1)
        return child.returncode
    finally:
        if child.poll() is None:
            os.killpg(child.pid, signal.SIGTERM)
            try:
                child.wait(timeout=15)
            except sp.TimeoutExpired:
                os.killpg(child.pid, signal.SIGKILL)
                child.wait()


def main():
    os.chdir(root)
    os.umask(0o077)
    require(not directory.exists(), 'chain already exists')
    previous = json.loads((prior / 'window.json').read_text())
    require(previous['chain'] == chain and previous['verdict'] == 'blocked' and
            previous['start'] == 1797434547.3981268 and not previous['events'] and
            'serviceSeconds' not in previous and previous['protection'] == 'unchanged',
            'not the approved pre-launch refusal')
    start = clock() - (time.time() - previous['start'])
    require(0 < clock() - start < 1200, 'setup window expired')
    run('node', guard, 'verify', prior / 'before.json')
    evidence.mkdir()
    snapshot = evidence / 'before.json'
    run('node', guard, 'snapshot', snapshot)
    report = {'chain': chain, 'start': previous['start'], 'events': [], 'verdict': 'blocked'}
    owned = False
    try:
        run('node', '--input-type=module', '-e', """
          import {packetSeal} from './TO/practical/jlcp-validation/a-ready.mjs';
          import {compile} from './TO/practical/jlcp/packet.mjs';
          import {git,verify,child,check,json} from './TO/practical/jlcp/profile.mjs';
          import {admitUnderPreflight,policySha256} from './agentkit/src/preflight/admission.ts';
          import {listFiles,sha256} from './agentkit/src/run/evidence.ts';
          import {loadRunnerConfig,loadArm} from './agentkit/src/run/runner.ts';
          import {writeFileSync} from 'node:fs';
          const c=loadRunnerConfig(child+'/runner.json'), a=loadArm(child+'/arm.json');
          const pf=admitUnderPreflight(c.preflight,{profile_sha256:sha256(JSON.stringify(listFiles(a.profile.source))),
            policy_sha256:policySha256(c.policy)});
          const baseline=json(process.argv[1]);
          const seal=packetSeal(compile('03',baseline.base,'A'));
          check(pf==='694b50db-5281-4a74-b553-5f853886ba59' && baseline.verdict==='offline-only' &&
            baseline.profile===await verify() && baseline.controller===git('log','-1','--format=%H','--','TO/practical/jlcp') &&
            JSON.stringify(baseline.packet)===JSON.stringify(seal),'baseline drift');
          writeFileSync(process.argv[2],JSON.stringify({pf,baseline,revision:git('rev-parse','HEAD'),
            chain:'renderer-a-01',variant:'A',limits:{total:7800,cleanup:300,setup:1200,evaluation:1200,attempts:2}}),{flag:'wx'});
        """, state / 'a-readiness-4LLoHM/report.json', evidence / 'campaign.json')
        require(not override.exists() and not override.is_symlink() and
                all(active(u) in ('inactive', 'failed') for u in ['llama-qwen38', 'llama-qwen38-p']),
                'serving slot not free')
        require(not sp.check_output(['ss', '-H', '-ltn', 'sport = :8081']), 'port occupied')
        require(not set(sp.check_output(['ps', '-eo', 'comm='], text=True).splitlines()) &
                {'firefox', 'chrome', 'chromium', 'firefox-bin', 'chrome-bin', 'chromium-bin'}, 'browser busy')
        owned = True
        run(service, '--spec-type', 'draft-mtp', timeout=min(360, 1200 - (clock()-start)))
        report['serviceSeconds'] = clock() - start
        report['exit'] = supervise(start, report['events'])
        report['verdict'] = 'controller exited'
    finally:
        cleanup = clock()
        try:
            if owned and override.exists():
                expected = f'[Service]\nExecStart=\nExecStart={Path.home()}/AI/tools/llama-launch.sh {Path.home()}/AI/profiles/local-qwen38.env --spec-type draft-mtp\n'
                require(override.read_text() == expected and active('llama-qwen38-p') in ('inactive', 'failed'),
                        'service ownership changed')
                run(service, '--reset', timeout=180)
                require(not override.exists() and active('llama-qwen38') == 'inactive', 'reset failed')
                report['serviceReset'] = True
        finally:
            try:
                run('node', guard, 'verify', snapshot)
                report['protection'] = 'unchanged'
            finally:
                report.update(seconds=clock()-start, cleanupSeconds=clock()-cleanup+previous['cleanupSeconds'])
                (evidence / 'window.json').write_text(json.dumps(report, indent=2))
                print(json.dumps(report), flush=True)
                require(report['seconds'] <= 7800 and report['cleanupSeconds'] <= 300, 'window exceeded')
    return report['exit']


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, lambda *_: exit(1))
    raise SystemExit(main())
