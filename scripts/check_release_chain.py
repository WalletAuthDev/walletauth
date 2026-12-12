#!/usr/bin/env python3
"""Report the latest workflow runs and their job states across the release chain."""

from html import escape
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen


REPOSITORIES = ('WalletAuthDev/walletauth', 'WalletAuthDev/cli', 'WalletAuthDev/skills')
MONITOR = '.github/workflows/release-chain-status.yml'
OK_CONCLUSIONS = {'success', 'skipped', 'neutral'}


def api(repository, path):
    headers = {'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
    token = os.environ.get('GH_TOKEN')
    if repository == REPOSITORIES[0] and token:
        headers['Authorization'] = f'Bearer {token}'
    request = Request(f'https://api.github.com/repos/{repository}/{path}', headers=headers)
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def collection(repository, path, key):
    page = 1
    while True:
        result = api(repository, f'{path}?per_page=100&page={page}')[key]
        yield from result
        if len(result) < 100:
            return
        page += 1


def display(value):
    return escape(' '.join(str(value).split())).replace('|', '&#124;').replace('[', '&#91;').replace(']', '&#93;')


def state(record):
    if record['status'] == 'completed':
        conclusion = record.get('conclusion') or 'unknown'
        return conclusion, conclusion not in OK_CONCLUSIONS
    if record['status'] == 'waiting':
        return 'waiting for approval or protection rule', False
    return record['status'], False


def report():
    lines = ['# WalletAuth release chain status']
    failed = False
    for repository in REPOSITORIES:
        lines += ['', f'## {repository}', '', '| Workflow run | Job | Status |', '| --- | --- | --- |']
        try:
            workflows = list(collection(repository, 'actions/workflows', 'workflows'))
        except (OSError, ValueError, KeyError) as error:
            lines.append(f'| Workflow list | — | API error: {display(error)} |')
            failed = True
            continue
        for workflow in workflows:
            if workflow['state'] != 'active' or workflow['path'] == MONITOR:
                continue
            name = display(workflow['name'])
            try:
                workflow_id = int(workflow['id'])
                runs = api(repository, f'actions/workflows/{workflow_id}/runs?per_page=5')['workflow_runs']
                if not runs:
                    lines.append(f'| {name} | — | No runs yet |')
                for index, run in enumerate(runs):
                    if index and run['status'] == 'completed':
                        continue
                    run_id = int(run['id'])
                    link = f'[{name} #{run_id}](https://github.com/{repository}/actions/runs/{run_id})'
                    run_state, run_failed = state(run)
                    lines.append(f'| {link} | — | {display(run_state)} |')
                    failed |= run_failed
                    for job in collection(repository, f'actions/runs/{run_id}/jobs', 'jobs'):
                        job_state, job_failed = state(job)
                        lines.append(f'| {link} | {display(job["name"])} | {display(job_state)} |')
                        failed |= job_failed
            except (OSError, ValueError, KeyError) as error:
                lines.append(f'| {name} | — | API error: {display(error)} |')
                failed = True
    return '\n'.join(lines) + '\n', failed


if __name__ == '__main__':
    summary, failed = report()
    if summary_path := os.environ.get('GITHUB_STEP_SUMMARY'):
        with Path(summary_path).open('a', encoding='utf-8') as output:
            output.write(summary)
    else:
        print(summary, end='')
    raise SystemExit(int(failed))
