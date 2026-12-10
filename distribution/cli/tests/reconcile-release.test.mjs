import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { prepareGithubDraft, verifyPublishedNpm, releaseState, stageState } from '../scripts/reconcile-release.mjs';
import { applySkillSnapshot } from '../scripts/promote-skill.mjs';

const repository = 'https://github.com/WalletAuthDev/cli';
const workflow = '.github/workflows/publish-coordinated.yml';
const tarball = Buffer.from('fixture artifact only');
const sha = (algorithm, bytes) => createHash(algorithm).update(bytes).digest('hex');
const selection = { version: '0.1.1', source: '0'.repeat(40), run: '123', hash: sha('sha256', tarball) };
const identity = 'URI:' + repository + '/' + workflow + '@refs/heads/main';
const tarballName = 'walletauth-cli-' + selection.version + '.tgz';
const registry = 'https://registry.npmjs.org';
const releaseUrl = registry + '/walletauth-cli/-/' + tarballName;
const stageId = '32336cc8-9364-4573-9359-149cb32db698';
const contents = {
  'LICENSE': Buffer.from('fixture license'),
  'SKILL.md': Buffer.from('fixture skill'),
  'references/workflow.md': Buffer.from('fixture instructions'),
};
const manifest = {
  version: selection.version, source: selection.source, upstream: '1'.repeat(40), run: selection.run,
  files: { [tarballName]: selection.hash },
  skill: Object.fromEntries(Object.entries(contents).map(([path, bytes]) => [path, sha('sha256', bytes)])),
};

function statement() {
  return {
    _type: 'https://in-toto.io/Statement/v1',
    subject: [{ name: 'pkg:npm/walletauth-cli@' + selection.version, digest: { sha512: sha('sha512', tarball) } }],
    predicateType: 'https://slsa.dev/provenance/v1',
    predicate: {
      buildDefinition: {
        buildType: 'https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1',
        externalParameters: { workflow: { repository, path: workflow, ref: 'refs/heads/main' } },
        internalParameters: { github: { event_name: 'push' } },
        resolvedDependencies: [{ uri: 'git+' + repository + '@refs/heads/main', digest: { gitCommit: selection.source } }],
      },
      runDetails: {
        builder: { id: 'https://github.com/actions/runner/github-hosted' },
        metadata: { invocationId: repository + '/actions/runs/123/attempts/1' },
      },
    },
  };
}

function fetcher({ state = 200, bytes = tarball, hasProvenance = true, latest = selection.version } = {}) {
  return async url => {
    switch (url) {
      case registry + '/walletauth-cli/' + selection.version:
        return new Response(state === 404 ? null : JSON.stringify({
          name: 'walletauth-cli', version: selection.version,
          dist: { tarball: releaseUrl, integrity: 'sha512-' + createHash('sha512').update(tarball).digest('base64'),
            attestations: hasProvenance ? { url: registry + '/-/npm/v1/attestations/walletauth-cli@0.1.1' } : null },
        }), { status: state });
      case releaseUrl:
        return new Response(bytes);
      case registry + '/walletauth-cli':
        return new Response(JSON.stringify({ 'dist-tags': { latest } }));
      default:
        throw new Error('Unexpected fixture URL: ' + url);
    }
  };
}

test('npm must be public with exact bytes, provenance and current stable tag', async () => {
  const audit = async () => ({ statement: statement(), identity });
  assert.equal(await verifyPublishedNpm(selection, { fetcher: fetcher({ state: 404 }), audit }), 'pending');
  assert.equal(await verifyPublishedNpm(selection, { fetcher: fetcher(), audit }), 'verified');
  await assert.rejects(verifyPublishedNpm(selection, { fetcher: fetcher({ bytes: Buffer.from('tampered') }), audit }), /differs/);
  await assert.rejects(verifyPublishedNpm(selection, { fetcher: fetcher({ hasProvenance: false }), audit }), /lacks registry provenance/);
  await assert.rejects(verifyPublishedNpm(selection, { fetcher: fetcher({ latest: '0.1.2' }), audit }), /latest tag differs/);
});

test('a verified signature alone cannot authorize a different workflow, source or run', async () => {
  const cases = [
    bundle => { bundle.identity += '-fork'; },
    bundle => { bundle.statement.predicate.buildDefinition.resolvedDependencies[0].digest.gitCommit = '5'.repeat(40); },
    bundle => { bundle.statement.predicate.runDetails.metadata.invocationId += '9'; },
    bundle => { bundle.statement.subject[0].digest.sha512 = 'f'.repeat(128); },
  ];
  for (const change of cases) {
    const bundle = { statement: statement(), identity };
    change(bundle);
    await assert.rejects(verifyPublishedNpm(selection, { fetcher: fetcher(), audit: async () => bundle }), /does not identify/);
  }
});

test('stage receipts are tied to the candidate and an ambiguous stage stays attempted', () => {
  const receipt = { package: 'walletauth-cli', version: manifest.version, run: manifest.run, sha256: selection.hash };
  assert.equal(stageState({ ...receipt, status: 'staging-attempted' }, manifest), 'staging-attempted');
  assert.equal(stageState({ ...receipt, status: 'staged', stageId }, manifest), 'staged');
  assert.throws(() => stageState({ ...receipt, status: 'staged', stageId, run: '321' }, manifest), /not bound/);
  assert.throws(() => stageState({ ...receipt, status: 'staged' }, manifest), /not bound/);
  assert.throws(() => stageState({ ...receipt, status: 'staged', stageId: '-'.repeat(36) }, manifest), /not bound/);
});

test('GitHub drafts resume with missing assets and public history cannot be repaired by replacement', () => {
  const manifestHash = '2'.repeat(64);
  const draft = { draft: true, tag_name: 'v0.1.1', prerelease: false, target_commitish: manifest.source, assets: [] };
  assert.deepEqual(releaseState(undefined, manifest, manifestHash), { status: 'absent', missing: [tarballName, 'candidate.json'] });
  assert.deepEqual(releaseState(draft, manifest, manifestHash), { status: 'draft', missing: [tarballName, 'candidate.json'] });
  draft.assets.push({ name: tarballName, state: 'uploaded', digest: 'sha256:' + selection.hash });
  assert.deepEqual(releaseState(draft, manifest, manifestHash), { status: 'draft', missing: ['candidate.json'] });
  const published = { ...draft, draft: false, published_at: '2026-12-09T12:00:00Z' };
  assert.throws(() => releaseState(published, manifest, manifestHash), /incomplete/);
  draft.assets.push({ name: 'candidate.json', state: 'uploaded', digest: 'sha256:' + manifestHash });
  assert.deepEqual(releaseState(published, manifest, manifestHash), { status: 'public', missing: [] });
  assert.throws(() => releaseState({ ...published, target_commitish: '5'.repeat(40) }, manifest, manifestHash), /different/);
  draft.assets[0].digest = 'sha256:' + '0'.repeat(64);
  assert.throws(() => releaseState(published, manifest, manifestHash), /substituted/);
});

test('fills a newly created draft by ID without waiting for the release list', () => {
  const manifestHash = '2'.repeat(64);
  const draft = { id: 456, draft: true, tag_name: 'v0.1.1', prerelease: false, target_commitish: manifest.source, assets: [] };
  const releases = 'repos/WalletAuthDev/cli/releases';
  const expected = [tarballName, 'candidate.json'];
  const uploaded = [];
  const runGh = args => {
    if (args[1] === 'repos/WalletAuthDev/cli/git/matching-refs/tags/v0.1.1') return '[]';
    if (args[3] === releases) {
      assert.ok(args.includes('draft=true'));
      assert.ok(args.includes('target_commitish=' + manifest.source));
      return JSON.stringify(draft);
    }
    const file = expected[uploaded.length];
    assert.deepEqual(args, ['api', '--method', 'POST', 'https://uploads.github.com/' + releases + '/456/assets?name=' + file,
      '--header', 'Content-Type: application/octet-stream', '--input', join('candidate', file)]);
    uploaded.push(file);
    return JSON.stringify({ name: file, state: 'uploaded', digest: 'sha256:' + (manifest.files[file] ?? manifestHash) });
  };
  assert.deepEqual(prepareGithubDraft('candidate', manifest, manifestHash, undefined, runGh), { github: 'draft', tag: 'v0.1.1' });
  assert.deepEqual(uploaded, expected);

  draft.assets.push({ name: tarballName, state: 'uploaded', digest: 'sha256:' + selection.hash });
  assert.throws(() => prepareGithubDraft('candidate', manifest, manifestHash, draft, args => {
    assert.match(args[3], /\/456\/assets\?name=candidate\.json$/);
    return JSON.stringify({ name: 'candidate.json', state: 'uploaded', digest: 'sha256:' + selection.hash });
  }), /substituted asset/);
});

function git(directory, ...args) {
  return execFileSync('git', ['-c', 'user.name=Fixtures', '-c', 'user.email=fixtures@localhost', ...args],
    { cwd: directory, encoding: 'utf8', stdio: 'pipe' });
}

test('catalog publication preserves unrelated files, is idempotent, and refuses history changes', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'walletauth-catalog-test-'));
  t.after(() => rm(directory, { force: true, recursive: true }));
  git(directory, 'init', '-qb', 'main');
  await writeFile(join(directory, 'README.md'), 'catalog-owned docs\n');
  git(directory, 'add', 'README.md');
  git(directory, 'commit', '-qm', 'Catalog bootstrap');

  assert.deepEqual(await applySkillSnapshot(directory, contents, manifest), { changed: true, version: selection.version });
  assert.equal(await readFile(join(directory, 'README.md'), 'utf8'), 'catalog-owned docs\n');
  git(directory, 'add', '-A');
  git(directory, 'commit', '-qm', 'Verified skill publication');
  assert.deepEqual(await applySkillSnapshot(directory, contents, manifest), {
    changed: false, version: selection.version, catalogCommit: git(directory, 'rev-parse', 'HEAD').trim(),
  });
  await assert.rejects(applySkillSnapshot(directory, contents, { ...manifest, version: '0.1.0' }), /downgrade/);
  await assert.rejects(applySkillSnapshot(directory, contents, { ...manifest, source: '4'.repeat(40) }), /different release/);
  await writeFile(join(directory, 'skills/walletauth/SKILL.md'), 'Unreviewed catalog edit');
  git(directory, 'add', '-A');
  git(directory, 'commit', '-qm', 'Manual edit');
  await assert.rejects(applySkillSnapshot(directory, contents, manifest), /differs from its record/);
});

test('reconciliation cannot create a new npm stage and GitHub publication remains protected', async () => {
  const workflow = await readFile(new URL('../downstream/reconcile-release.yml', import.meta.url), 'utf8');
  const release = await readFile(new URL('../downstream/publish-coordinated.yml', import.meta.url), 'utf8');
  assert.notEqual(workflow.match(/^  group: (.+)$/m)[1], release.match(/^  group: (.+)$/m)[1]);
  const publish = workflow.split('\n  publish:\n')[1].split('\n  catalog:\n')[0];
  assert.match(publish, /needs\.inspect\.outputs\.npm == 'verified'/);
  assert.match(publish, /environment: release/);
  assert.match(publish, /reconcile-release\.mjs publish/);
  const catalog = workflow.split('\n  catalog:\n')[1];
  assert.match(catalog, /needs\.inspect\.outputs\.github == 'public' \|\| needs\.publish\.result == 'success'/);
  assert.match(catalog, /repositories: skills/);
  assert.doesNotMatch(workflow, /npm (?:publish|stage|dist-tag)|id-token: write/);
});
