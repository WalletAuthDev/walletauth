#!/usr/bin/env python3
"""Route the installed CLI lifecycle fixture through a local Codex App Server."""

import json
import os
from pathlib import Path
import subprocess
import sys


def main():
    workspace = Path(os.environ['WALLETAUTH_CODEX_WORKSPACE']).resolve(strict=True)
    codex_home = Path(os.environ['WALLETAUTH_CODEX_HOME']).resolve(strict=True)
    executable = Path(os.environ['WALLETAUTH_CODEX_EXECUTABLE']).absolute()
    state = Path(os.environ['XDG_STATE_HOME']).absolute()
    arguments = sys.argv[1:]
    if arguments[0] in {'init', 'doctor'}:
        state.mkdir(mode=0o700, parents=True, exist_ok=True)
    env = {'HOME': str(codex_home.parent), 'CODEX_HOME': str(codex_home), 'PATH': os.environ['PATH']}
    app = subprocess.Popen(['codex', 'app-server', '--stdio'], cwd=workspace, env=env,
                           stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, text=True)

    def send(message):
        app.stdin.write(json.dumps(message) + '\n')
        app.stdin.flush()

    def request(request_id, method, params):
        send({'id': request_id, 'method': method, 'params': params})
        for line in app.stdout:
            reply = json.loads(line)
            if reply.get('id') == request_id:
                if 'error' in reply:
                    raise RuntimeError(f'{method}: {reply["error"]}')
                return reply['result']
        raise RuntimeError(f'Codex exited before answering {method}.')

    try:
        request(1, 'initialize', {'clientInfo': {'name': 'walletauth-test', 'version': '1'},
                                  'capabilities': {'experimentalApi': True}})
        send({'method': 'initialized'})
        if arguments[0] == 'doctor':
            result = request(2, 'skills/list', {'cwds': [str(workspace)], 'forceReload': True})
            skills = [skill for project in result['data'] for skill in project['skills']
                      if skill['name'] == 'walletauth']
            expected = workspace / '.agents/skills/walletauth/SKILL.md'
            if len(skills) != 1 or Path(skills[0]['path']) != expected or not skills[0]['enabled']:
                raise RuntimeError('Expected one enabled packaged WalletAuth skill in the test workspace.')
            print('Codex discovered the packaged walletauth skill.', file=sys.stderr)
        result = request(3, 'command/exec', {
            'command': [str(executable), *arguments], 'cwd': str(workspace), 'timeoutMs': 20_000,
            'env': {'XDG_STATE_HOME': str(state), 'AGENT_AUTH_ORIGIN': ''},
            'sandboxPolicy': {'type': 'workspaceWrite', 'writableRoots': [str(state)],
                              'excludeSlashTmp': True, 'excludeTmpdirEnvVar': True,
                              'networkAccess': arguments[0] != 'doctor'},
        })
        print(result['stdout'], end='')
        print(result['stderr'], end='', file=sys.stderr)
        return result['exitCode']
    finally:
        app.terminate()
        app.wait(timeout=10)


if __name__ == '__main__':
    sys.exit(main())
