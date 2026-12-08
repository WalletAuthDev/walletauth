import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { classifyRelease, inspectCandidate, packageName, publicationState, signerWorkflow, sourceRepository } from '../downstream/release.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const candidateArchive = process.env.WALLETAUTH_TEST_TARBALL;
const hash = process.env.WALLETAUTH_TEST_SHA256;
const tarJson = file => JSON.parse(execFileSync('tar', ['-xOzf', candidateArchive, 'package/' + file], { encoding: 'utf8' }));
const source = tarJson('bundle/manifest.json').commit;
const version = tarJson('package.json').version;
const run = '123456789';
const selection = { source, version, run, hash };

async function fixture(t) {
  const dir = await mkdtemp(join(process.cwd(), 'candidate-'));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const asset = basename(candidateArchive);
  await copyFile(candidateArchive, join(dir, asset));
  const files = { [asset]: hash };
  for (const name of ['checksums.sha256', 'license.txt', 'sbom.spdx.json', 'security.json']) {
    const bytes = 'fixture ' + name;
    await writeFile(join(dir, name), bytes);
    files[name] = sha(bytes);
  }
  const manifest = {
    schema: 1, sourceRepository, source, workflow: signerWorkflow, version, run,
    tag: 'v' + version, package: packageName, executable: 'walletauth', files,
  };
  const save = () => writeFile(join(dir, 'release.json'), JSON.stringify(manifest));
  await save();
  return { dir, manifest, save, asset };
}

test('binds the exact candidate archive to the reviewed version, source, workflow and run', async t => {
  const { dir, manifest, save, asset } = await fixture(t);
  const verified = await inspectCandidate(dir, selection);
  assert.equal(verified.tarball, asset);
  assert.equal(verified.hashes[asset], hash);
  for (const difference of [{ version: '9.9.9' }, { source: 'd'.repeat(40) }, { run: '456' }, { hash: 'd'.repeat(64) }]) {
    await assert.rejects(inspectCandidate(dir, { ...selection, ...difference }), /does not match|inventory/);
  }
  manifest.sourceRepository = 'unexpected/repository';
  await save();
  await assert.rejects(inspectCandidate(dir, selection), /does not match/);
  manifest.sourceRepository = sourceRepository;
  manifest.workflow = sourceRepository + '/.github/workflows/other.yml';
  await save();
  await assert.rejects(inspectCandidate(dir, selection), /does not match/);
});

test('rejects missing, unexpected and modified assets', async t => {
  const { dir, asset } = await fixture(t);
  const notice = join(dir, 'license.txt');
  await rm(notice);
  await assert.rejects(inspectCandidate(dir, selection), /inventory/);
  await writeFile(notice, 'fixture license.txt');
  await writeFile(join(dir, 'unexpected'), 'unexpected');
  await assert.rejects(inspectCandidate(dir, selection), /inventory/);
  await rm(join(dir, 'unexpected'));
  await writeFile(join(dir, asset), 'substitute');
  await assert.rejects(inspectCandidate(dir, selection), /Asset digest mismatch/);
});

test('refuses publication commands when attestation verification fails', async t => {
  const { dir } = await fixture(t);
  const helper = new URL('../downstream/release.mjs', import.meta.url);
  const bin = await mkdtemp(join(process.cwd(), 'gh-fixture-'));
  t.after(() => rm(bin, { force: true, recursive: true }));
  const log = join(bin, 'commands');
  await writeFile(join(bin, 'gh'), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$GITHUB_COMMAND_LOG"\nexit 1\n', { mode: 0o700 });
  for (const op of ['prepare', 'publish']) {
    await writeFile(log, '');
    const processResult = spawnSync(process.execPath, [helper.pathname, op, dir, '--source', source, '--run', run,
      '--version', version, '--hash', hash, '--target', 'b'.repeat(40)], {
      encoding: 'utf8', env: { ...process.env, PATH: bin + ':' + process.env.PATH, GITHUB_COMMAND_LOG: log },
    });
    assert.equal(processResult.status, 1);
    const commands = (await readFile(log, 'utf8')).trim().split('\n');
    assert.equal(commands.length, 1);
    assert.match(commands[0], /^attestation verify /);
    assert.ok(commands[0].includes('--signer-workflow ' + signerWorkflow));
    assert.ok(commands[0].includes('--source-digest ' + source));
  }
});

test('reconciles partial drafts and completed versions without allowing asset replacement', () => {
  const target = 'b'.repeat(40);
  const expected = { 'walletauth.tgz': '5'.repeat(64), 'release.json': '6'.repeat(64) };
  const draft = { draft: true, target_commitish: target, assets: [] };
  const asset = name => ({ name, state: 'uploaded', digest: 'sha256:' + expected[name] });
  assert.deepEqual(classifyRelease(null, expected, target), {
    phase: 'absent', missing: Object.keys(expected),
  });
  draft.assets = [asset('walletauth.tgz')];
  assert.deepEqual(classifyRelease(draft, expected, target), { phase: 'draft', missing: ['release.json'] });
  assert.throws(() => classifyRelease({ ...draft, draft: false, published_at: '2026-12-08' }, expected, target),
    /Public GitHub release is incomplete/);
  assert.throws(() => classifyRelease(draft, expected, 'c'.repeat(40)), /target differs/);
  draft.assets.push(asset('release.json'));
  assert.deepEqual(classifyRelease({ ...draft, draft: false, published_at: '2026-12-08' }, expected, target),
    { phase: 'public', missing: [] });
  assert.equal(publicationState('draft', 'unavailable'), 'pending');
  assert.equal(publicationState('public', 'unavailable'), 'partial');
  assert.equal(publicationState('draft', 'public'), 'partial');
  assert.equal(publicationState('public', 'public'), 'complete');
  draft.assets[1].digest = 'sha256:' + '7'.repeat(64);
  assert.throws(() => classifyRelease(draft, expected, target), /substituted/);
});

test('workflow permissions and actions keep npm staging and reviewed GitHub publication separate', async () => {
  const canonical = await readFile(new URL('../../../.github/workflows/release-cli.yml', import.meta.url), 'utf8');
  const downstream = await readFile(new URL('../downstream/publish.yml', import.meta.url), 'utf8');
  for (const workflow of [canonical, downstream]) {
    const events = JSON.parse(workflow.match(/^on: (.+)$/m)[1]);
    assert.deepEqual(Object.keys(events), ['workflow_dispatch']);
    assert.match(workflow, /^permissions: {}$/m);
    assert.match(workflow, /cancel-in-progress: false/);
    assert.ok([...workflow.matchAll(/uses: (.+)$/gm)].every(([, action]) => /@[0-9a-f]{40}(?: |$)/.test(action)));
  }
  assert.doesNotMatch(canonical, /contents: write|npm publish|npm dist-tag/);
  assert.match(canonical, /environment: npm-staging/);
  assert.match(canonical, /npm stage publish/);
  assert.match(downstream, /environment: release/);
  assert.doesNotMatch(downstream, /id-token: write|npm stage publish|npm publish/);
  assert.match(downstream, /CANONICAL_ARTIFACT_READ_TOKEN/);
});
