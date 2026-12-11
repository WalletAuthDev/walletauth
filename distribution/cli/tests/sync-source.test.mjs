import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { synchronize } from '../scripts/sync-source.mjs';

const manifestPath = 'distribution/cli/sync-manifest.json';
const policy = {
  version: 1, targetRepository: 'WalletAuthDev/cli', preserve: ['.github', 'README.md'],
  paths: [{ source: 'cli', target: 'cli', delete: true }, { source: 'license', target: 'licenses/CLI', delete: false }],
};

async function write(root, path, contents, options) {
  const target = join(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, contents, options);
}

function git(root, ...args) {
  return execFileSync('git', ['-c', 'user.name=Fixtures', '-c', 'user.email=fixtures@localhost', ...args],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function commit(root) {
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'Fixture revision');
  return git(root, 'rev-parse', 'HEAD');
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'walletauth-sync-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = join(root, 'upstream');
  const target = join(root, 'downstream');
  for (const repo of [source, target]) {
    await mkdir(repo);
    git(repo, 'init', '-qb', 'main');
  }
  await write(source, manifestPath, JSON.stringify(policy));
  await write(source, 'cli/command.ts', 'export const cli = 1;\n', { mode: 0o755 });
  await write(source, 'license', 'CLI license\n');
  await write(source, 'ignored', 'Upstream-only file\n');
  await write(target, '.github/workflows/ci.yml', 'Downstream CI\n');
  await write(target, 'README.md', 'Downstream documentation\n');
  const revision = commit(source);
  commit(target);
  return { source, target, revision };
}

test('copies committed source and digests while preserving downstream-owned files', async t => {
  const { source, target, revision } = await fixture(t);
  await write(source, 'cli/command.ts', 'Uncommitted bytes\n');
  assert.deepEqual(await synchronize(source, target, revision), {
    changed: true, upstream: revision, paths: ['cli/command.ts', 'licenses/CLI', '.walletauth-sync.json'],
  });
  assert.equal(await readFile(join(target, 'cli/command.ts'), 'utf8'), 'export const cli = 1;\n');
  assert.equal(await readFile(join(target, '.github/workflows/ci.yml'), 'utf8'), 'Downstream CI\n');
  assert.equal(await readFile(join(target, 'README.md'), 'utf8'), 'Downstream documentation\n');
  await assert.rejects(readFile(join(target, 'ignored')), { code: 'ENOENT' });
  const state = JSON.parse(await readFile(join(target, '.walletauth-sync.json')));
  assert.equal(state.upstream, revision);
  assert.equal(state.files['cli/command.ts'].mode, '100755');
  assert.match(state.files['cli/command.ts'].sha256, /^[a-f0-9]{64}$/);
});

test('same inputs and unrelated upstream changes do not create a new downstream diff', async t => {
  const { source, target, revision } = await fixture(t);
  await synchronize(source, target, revision);
  commit(target);
  await write(source, 'ignored', 'Another upstream-only file\n');
  const unrelated = commit(source);
  assert.deepEqual(await synchronize(source, target, unrelated), { changed: false, upstream: revision });
  assert.equal(git(target, 'status', '--short'), '');
});

test('propagates only authorized deletion and rejects an older source revision', async t => {
  const { source, target, revision } = await fixture(t);
  await synchronize(source, target, revision);
  commit(target);
  await rm(join(source, 'cli/command.ts'));
  const deletion = commit(source);
  await synchronize(source, target, deletion);
  await assert.rejects(readFile(join(target, 'cli/command.ts')), { code: 'ENOENT' });
  commit(target);
  await assert.rejects(synchronize(source, target, revision), /does not descend/);
  await rm(join(source, 'license'));
  await assert.rejects(synchronize(source, target, commit(source)), /Required source path/);
  assert.equal(git(target, 'status', '--short'), '');
});

test('blocks unmanaged collisions and downstream edits before writing unrelated files', async t => {
  const { source, target, revision } = await fixture(t);
  await write(target, 'cli/command.ts', 'Downstream-owned file\n');
  const conflict = commit(target);
  await assert.rejects(synchronize(source, target, revision), /Unmanaged downstream file/);
  assert.equal(git(target, 'status', '--short'), '');
  git(target, 'revert', '--no-edit', conflict);
  await synchronize(source, target, revision);
  commit(target);
  await write(target, 'cli/command.ts', 'Downstream edit\n');
  commit(target);
  await write(source, 'cli/new.ts', 'New upstream file\n');
  await assert.rejects(synchronize(source, target, commit(source)), /Downstream changed managed path/);
  await assert.rejects(readFile(join(target, 'cli/new.ts')), { code: 'ENOENT' });
  assert.equal(git(target, 'status', '--short'), '');
});

test('rejects symlinks, credential-like files and protected destinations', async t => {
  const { source, target, revision } = await fixture(t);
  await symlink('.github', join(target, 'cli'));
  const symlinkCommit = commit(target);
  await assert.rejects(synchronize(source, target, revision), /Unsafe destination directory/);
  git(target, 'revert', '--no-edit', symlinkCommit);
  await symlink('../license', join(source, 'cli/link'));
  await assert.rejects(synchronize(source, target, commit(source)), /Unsupported entry/);
  await rm(join(source, 'cli/link'));
  await write(source, 'cli/placeholder.ts', '-----BEGIN ' + 'PRIVATE KEY-----\n');
  await assert.rejects(synchronize(source, target, commit(source)), /Possible credential material/);
  await write(source, manifestPath, JSON.stringify({ ...policy,
    paths: [{ source: 'cli', target: '.github/workflows', delete: true }],
  }));
  await assert.rejects(synchronize(source, target, commit(source)), /Invalid or overlapping/);
  assert.equal(git(target, 'status', '--short'), '');
});

test('adopts only the reviewed workflow bytes and records subsequent ownership', async t => {
  const { source, target } = await fixture(t);
  const filename = 'reconcile-release.yml';
  const template = 'distribution/cli/downstream/' + filename;
  const workflow = '.github/workflows/' + filename;
  const before = 'Observed malformed YAML\n';
  const desired = 'name: Reconcile\n';
  const adoptSha256 = createHash('sha256').update(before).digest('hex');
  await write(source, manifestPath, JSON.stringify({ ...policy, paths: [
    ...policy.paths, { source: template, target: workflow, delete: false, adoptSha256 },
  ] }));
  await write(source, template, desired);
  const revision = commit(source);

  await write(target, workflow, 'Unreviewed workflow\n');
  commit(target);
  await assert.rejects(synchronize(source, target, revision), /Unmanaged downstream file/);
  assert.equal(git(target, 'status', '--short'), '');

  await write(target, workflow, before);
  commit(target);
  const result = await synchronize(source, target, revision);
  assert.ok(result.paths.includes(workflow));
  assert.equal(await readFile(join(target, workflow), 'utf8'), desired);
  assert.equal(await readFile(join(target, '.github/workflows/ci.yml'), 'utf8'), 'Downstream CI\n');
  const state = JSON.parse(await readFile(join(target, '.walletauth-sync.json')));
  assert.equal(state.files[workflow].sha256, createHash('sha256').update(desired).digest('hex'));
  commit(target);
  assert.equal((await synchronize(source, target, revision)).changed, false);

  await write(target, workflow, before);
  commit(target);
  await assert.rejects(synchronize(source, target, revision), /Downstream changed managed path/);
});

test('only the two exact release template mappings may enter .github', async t => {
  const { source, target } = await fixture(t);
  const valid = { source: 'distribution/cli/downstream/publish-coordinated.yml',
    target: '.github/workflows/publish-coordinated.yml', delete: false };
  for (const replacement of [
    { target: '.github/workflows/ci.yml' }, { source: 'cli/command.ts' }, { delete: true }, { adoptSha256: 'main' },
  ]) {
    await write(source, manifestPath, JSON.stringify({ ...policy, paths: [{ ...valid, ...replacement }] }));
    await assert.rejects(synchronize(source, target, commit(source)), /Invalid or overlapping/);
  }
  assert.equal(git(target, 'status', '--short'), '');
});
