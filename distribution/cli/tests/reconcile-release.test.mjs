import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { prepareGithubDraft, verifyPublishedNpm, releaseState, stageState, verifyRecoveryHistory } from '../scripts/reconcile-release.mjs';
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

test('the publication watcher polls the selected version and stops at its limit', async () => {
  const versionUrl = registry + '/walletauth-cli/' + selection.version;
  let reads = 0;
  let pauses = 0;
  const pause = async milliseconds => {
    assert.equal(milliseconds, 60_000);
    pauses += 1;
  };
  const audit = async () => ({ statement: statement(), identity });
  const pending = async url => {
    assert.equal(url, versionUrl);
    return new Response(null, { status: 404 });
  };
  assert.equal(await verifyPublishedNpm(selection, { fetcher: pending, pause, attempts: 3 }), 'pending');
  assert.equal(pauses, 2);

  const registryFixture = fetcher();
  const publishesLater = url => url === versionUrl && ++reads < 2 ? pending(url) : registryFixture(url);
  assert.equal(await verifyPublishedNpm(selection, { fetcher: publishesLater, audit, pause, attempts: 3 }), 'verified');
  assert.equal(reads, 2);
  assert.equal(pauses, 3);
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

test('a recovery receipt keeps the candidate identity and provenance identifies the actual staging execution', async () => {
  const staging = { event: 'workflow_dispatch', run: '126', source: '2'.repeat(40) };
  const receipt = { status: 'staged', package: 'walletauth-cli', version: selection.version, run: selection.run,
    sha256: selection.hash, stageId, staging };
  assert.equal(stageState(receipt, manifest), 'staged');
  assert.throws(() => stageState({ ...receipt, staging: { ...staging, run: selection.run } }, manifest), /not bound/);
  const provenance = statement();
  provenance.predicate.buildDefinition.internalParameters.github.event_name = staging.event;
  provenance.predicate.buildDefinition.resolvedDependencies[0].digest.gitCommit = staging.source;
  provenance.predicate.runDetails.metadata.invocationId = repository + '/actions/runs/126/attempts/1';
  const options = { fetcher: fetcher(), audit: async () => ({ statement: provenance, identity }) };
  assert.equal(await verifyPublishedNpm({ ...selection, staging }, options), 'verified');
  await assert.rejects(verifyPublishedNpm(selection, options), /staging run/);
  provenance.predicate.runDetails.metadata.invocationId = repository + '/actions/runs/126/attempts/2';
  await assert.rejects(verifyPublishedNpm({ ...selection, staging }, options), /staging run/);
});

test('recovery requires proof that the original and every earlier recovery skipped staging', () => {
  const common = { path: workflow, head_branch: 'main', status: 'completed', workflow_id: 9 };
  const original = { ...common, event: 'push', head_sha: selection.source, created_at: '2026-12-10T06:31:06Z', run_attempt: 2 };
  const current = { ...common, event: 'workflow_dispatch', display_title: 'Recover candidate 123', run_number: 8, run_attempt: 1 };
  const previous = { id: 125, display_title: current.display_title, run_number: 7, run_attempt: 1, status: 'completed' };
  const skipped = { name: 'stage', status: 'completed', conclusion: 'skipped', run_attempt: 1 };
  const jobs = { 123: [skipped, { ...skipped, run_attempt: 2 }], 125: [skipped] };
  const runGh = args => {
    const route = args.at(-1);
    if (route.endsWith('/runs/123')) return JSON.stringify(original);
    if (route.endsWith('/runs/126')) return JSON.stringify(current);
    if (route.includes('/workflows/9/runs?')) return JSON.stringify([{ total_count: 1, workflow_runs: [previous] }]);
    const match = /\/runs\/(\d+)\/jobs\?filter=all/.exec(route);
    assert.ok(match, route);
    return JSON.stringify([{ jobs: jobs[match[1]] }]);
  };
  assert.doesNotThrow(() => verifyRecoveryHistory(selection, '126', runGh));
  jobs[125] = [{ ...skipped, conclusion: 'failure' }];
  assert.throws(() => verifyRecoveryHistory(selection, '126', runGh), /prior staging job/);
  jobs[125] = [skipped];
  jobs[123] = [skipped];
  assert.throws(() => verifyRecoveryHistory(selection, '126', runGh), /prior staging job/);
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
  const manualRelease = await readFile(new URL('../downstream/publish.yml', import.meta.url), 'utf8');
  assert.notEqual(workflow.match(/^  group: (.+)$/m)[1], release.match(/^  group: (.+)$/m)[1]);
  const events = JSON.parse(workflow.match(/^on: (.+)$/m)[1]);
  assert.ok(events.schedule.length > 0);
  assert.deepEqual(events.workflow_run, {
    workflows: [release.match(/^name: (.+)$/m)[1]], types: ['completed'], branches: ['main'],
  });
  const inspect = workflow.split('\n  inspect:\n')[1].split('\n  publish:\n')[0];
  assert.match(inspect, /github\.repository == 'WalletAuthDev\/cli' && github\.ref == 'refs\/heads\/main'/);
  assert.match(inspect, /github\.event\.workflow_run\.conclusion == 'success'/);
  assert.match(inspect, /github\.event\.workflow_run\.run_attempt == 1/);
  assert.match(inspect, /github\.event\.workflow_run\.head_repository\.full_name == github\.repository/);
  assert.match(inspect, /COMPLETED_RUN: \$\{\{ github\.event\.workflow_run\.id \}\}/);
  assert.match(inspect, /options\+=\(--wait-for-npm\)/);
  assert.doesNotMatch(inspect, /\bwrite\b/);
  const publish = workflow.split('\n  publish:\n')[1].split('\n  catalog:\n')[0];
  assert.match(publish, /if: github\.ref_protected && needs\.inspect\.outputs\.npm == 'verified' &&/);
  assert.match(publish, /\(needs\.inspect\.outputs\.github == 'draft' \|\| needs\.inspect\.outputs\.github == 'absent'\)/);
  assert.match(publish, /^    environment: coordinated-release$/m);
  assert.match(manualRelease, /^    environment: release$/m);
  assert.match(publish, /contents: write/);
  assert.match(publish, /reconcile-release\.mjs publish/);
  const catalog = workflow.split('\n  catalog:\n')[1];
  assert.match(catalog, /needs\.inspect\.outputs\.github == 'public' \|\| needs\.publish\.result == 'success'/);
  assert.match(catalog, /repositories: skills/);
  assert.doesNotMatch(workflow, /npm (?:publish|stage|dist-tag)|id-token: write/);
});

test('catalog auto-merge checks the active rules and matches the promoted head', async () => {
  const workflow = await readFile(new URL('../downstream/reconcile-release.yml', import.meta.url), 'utf8');
  const catalog = workflow.split('\n  catalog:\n')[1];
  const rules = catalog.indexOf('gh api "repos/$repository/rules/branches/main"');
  const merge = catalog.indexOf('gh pr merge "$pr" --repo "$repository" --auto --merge --match-head-commit "$remote"');
  assert.ok(rules >= 0 && merge > rules);
  const authorization = catalog.slice(rules, merge);
  assert.match(authorization, /\.type == "pull_request"/);
  assert.match(authorization, /\.parameters\.strict_required_status_checks_policy == true/);
  assert.match(authorization, /\.context == "WalletAuth Skill verification" and \.integration_id == 15368/);
  assert.match(authorization, /\.allow_auto_merge == true/);
  assert.doesNotMatch(catalog, /--admin/);
});
