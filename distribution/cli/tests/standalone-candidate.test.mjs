import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { versionBump, verifyStandaloneCandidate } from '../scripts/standalone-candidate.mjs';

const workflow = new URL('../downstream/publish-coordinated.yml', import.meta.url);
const requestPath = 'distribution/cli/staging-recovery.json';

test('release preparation requires an increasing stable version', () => {
  assert.equal(versionBump('0.1.0', '0.1.0'), false);
  assert.equal(versionBump('0.1.0', '0.1.1'), true);
  assert.equal(versionBump('0.10.9', '1.0.0'), true);
  assert.throws(() => versionBump('0.10.0', '0.9.0'), /downgrade/);
  assert.throws(() => versionBump('0.1.0', '0.2.0-rc.1'), /stable SemVer/);
});

test('verifying rejects invalid revision, run ID and digest before reading assets', async () => {
  const valid = { source: 'a'.repeat(40), version: '0.1.1', run: '12', hash: 'b'.repeat(64) };
  for (const selection of [{ source: 'main' }, { version: '../0.1.1' }, { run: '0' }, { hash: 'latest' }]) {
    await assert.rejects(verifyStandaloneCandidate('/candidate', { ...valid, ...selection }), /Invalid reviewed candidate selection/);
  }
});

test('downstream workflow verifies immutable bytes and limits release authority to staging', async () => {
  const source = await readFile(workflow, 'utf8');
  const trigger = JSON.parse(source.match(/^on: (.+)$/m)[1]);
  assert.deepEqual(Object.keys(trigger), ['push', 'workflow_dispatch']);
  assert.deepEqual(trigger.push, { branches: ['main'], paths: ['distribution/cli/package.json', requestPath] });
  const recoveryInputs = trigger.workflow_dispatch.inputs;
  assert.deepEqual(Object.keys(recoveryInputs), ['candidate_run', 'tarball_sha256']);
  for (const input of Object.values(recoveryInputs)) {
    assert.equal(input.required, true);
    assert.equal(input.type, 'string');
  }
  assert.match(source, /^permissions: {}$/m);
  const dispatch = source.split('\n  dispatch-recovery:\n')[1].split('\n  build:\n')[0];
  assert.match(dispatch, /github.event_name == 'push' && github.run_attempt == 1 && github.repository == 'WalletAuthDev\/cli'/);
  assert.match(dispatch, /github.ref == 'refs\/heads\/main' && github.ref_protected/);
  assert.match(dispatch, /permissions:\n      actions: write\n      contents: read\n    steps:/);
  assert.doesNotMatch(dispatch, /npm stage publish|GH_TOKEN: \$\{\{ secrets\./);
  assert.equal(source.match(/actions: write/g).length, 1);
  const draft = source.split('\n  draft:\n')[1].split('\n  recover:\n')[0];
  const recovery = source.split('\n  recover:\n')[1].split('\n  stage:\n')[0];
  assert.match(draft, /needs: \[build, attest, recover\]/);
  assert.match(draft, /needs\.recover\.result == 'success'/);
  assert.match(draft, /contents: write/);
  assert.match(draft, /mode=verify-draft/);
  assert.doesNotMatch(draft, /id-token: write|npm stage publish/);
  assert.match(recovery, /reconcile-release\.mjs recover/);
  assert.doesNotMatch(recovery, /contents: write|id-token: write|verify-draft/);
  const permissions = source.split('\n  stage:\n')[1];
  assert.match(permissions, /github.run_attempt == 1/);
  assert.match(permissions, /github.ref_protected/);
  assert.match(permissions, /needs\.draft\.result == 'success'/);
  assert.doesNotMatch(permissions, /verify-draft|needs\.recover\.result == 'success'/);
  assert.match(permissions, /environment: npm-staging/);
  assert.match(permissions, /id-token: write/);
  assert.match(permissions, /needs: \[build, draft, recover\]/);
  assert.match(permissions, /gh attestation verify[\s\S]*--source-digest "\$CANDIDATE_SOURCE"[\s\S]*standalone-candidate\.mjs verify[\s\S]*npm stage publish/);
  assert.match(permissions, /reconcile-release\.mjs recover[\s\S]*npm stage publish/);
  assert.match(permissions, /unset GH_TOKEN NODE_AUTH_TOKEN NPM_TOKEN/);
  assert.match(permissions, /stage-receipt\.json/);
  assert.match(permissions, /\(\.\["walletauth-cli"\] \/\/ \.\)/);
  assert.doesNotMatch(source, /npm (?:publish|stage approve|dist-tag)|gh release edit/);
  assert.doesNotMatch(permissions, /contents: write/);
  for (const [, action] of source.matchAll(/uses: (.+)$/gm)) assert.match(action, /@[a-f0-9]{40}(?: |$)/);
});

test('a protected main update dispatches only a new valid recovery request for the same CLI version', async (t) => {
  const source = await readFile(workflow, 'utf8');
  const script = source.split('\n  dispatch-recovery:\n')[1].split('\n  build:\n')[0]
    .split('        run: |\n')[1].replace(/^ {10}/gm, '');
  const request = JSON.parse(await readFile(new URL('../staging-recovery.json', import.meta.url), 'utf8'));
  const directory = await mkdtemp(join(tmpdir(), 'walletauth-dispatch-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const repository = join(directory, 'repo');
  const bin = join(directory, 'bin');
  const log = join(directory, 'dispatch.log');
  await mkdir(join(repository, 'distribution/cli'), { recursive: true });
  await mkdir(bin);
  await writeFile(join(bin, 'gh'), '#!/bin/sh\ncase "$1" in\n  api) printf "%s\\n" "$LATEST" ;;\n  workflow) printf "%s\\n" "$@" >> "$LOG" ;;\n  *) exit 1 ;;\nesac\n', { mode: 0o700 });
  await writeFile(log, '');
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.test', ...args],
    { cwd: repository, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = () => {
    git('add', '.');
    git('commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  };
  const manifest = join(repository, 'distribution/cli/package.json');
  const scenario = (before, head, latest = head) => spawnSync('bash', ['-c', script], {
    cwd: repository, encoding: 'utf8', env: { ...process.env, PATH: bin + ':' + process.env.PATH,
      BEFORE: before, GITHUB_SHA: head, LATEST: latest, LOG: log },
  });

  git('init', '-q', '-b', 'main');
  await writeFile(manifest, JSON.stringify({ version: request.version }));
  const base = commit();
  await writeFile(manifest, JSON.stringify({ version: request.version, description: 'ordinary edit' }));
  const packageEdit = commit();
  assert.equal(scenario(base, packageEdit).status, 0);
  assert.equal(await readFile(log, 'utf8'), '');

  await writeFile(join(repository, requestPath), JSON.stringify(request));
  const requestCommit = commit();
  assert.equal(scenario(packageEdit, requestCommit, packageEdit).status, 1, 'an older main commit cannot dispatch');
  assert.equal(await readFile(log, 'utf8'), '');
  const fresh = scenario(packageEdit, requestCommit);
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.deepEqual((await readFile(log, 'utf8')).trim().split('\n'), [
    'workflow', 'run', 'publish-coordinated.yml', '--repo', 'WalletAuthDev/cli', '--ref', 'main',
    '-f', `candidate_run=${request.candidate_run}`, '-f', `tarball_sha256=${request.tarball_sha256}`,
  ]);

  await writeFile(log, '');
  await writeFile(join(repository, requestPath), JSON.stringify(request, null, 2));
  const reformatted = commit();
  assert.equal(scenario(requestCommit, reformatted).status, 0);
  await writeFile(join(repository, requestPath), JSON.stringify({ ...request, tarball_sha256: 'bad' }));
  const invalid = commit();
  assert.equal(scenario(reformatted, invalid).status, 4);
  await writeFile(manifest, JSON.stringify({ version: '0.1.2' }));
  await writeFile(join(repository, requestPath), JSON.stringify({ ...request, version: '0.1.2' }));
  const versionChanged = commit();
  assert.equal(scenario(invalid, versionChanged).status, 0);
  assert.equal(await readFile(log, 'utf8'), '');
});
