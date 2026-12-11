import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { versionBump, verifyStandaloneCandidate } from '../scripts/standalone-candidate.mjs';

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
  const source = await readFile(new URL('../downstream/publish-coordinated.yml', import.meta.url), 'utf8');
  const trigger = JSON.parse(source.match(/^on: (.+)$/m)[1]);
  assert.deepEqual(Object.keys(trigger), ['push', 'workflow_dispatch']);
  assert.deepEqual(trigger.push, { branches: ['main'], paths: ['distribution/cli/package.json'] });
  const recoveryInputs = trigger.workflow_dispatch.inputs;
  assert.deepEqual(Object.keys(recoveryInputs), ['candidate_run', 'tarball_sha256']);
  for (const input of Object.values(recoveryInputs)) {
    assert.equal(input.required, true);
    assert.equal(input.type, 'string');
  }
  assert.match(source, /^permissions: {}$/m);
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
