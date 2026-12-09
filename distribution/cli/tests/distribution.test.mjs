import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';

const prefix = process.env.WALLETAUTH_TEST_PREFIX;
const tarball = process.env.WALLETAUTH_TEST_TARBALL;
const sha256 = process.env.WALLETAUTH_TEST_SHA256;
const packageName = process.env.WALLETAUTH_TEST_PACKAGE ?? '@walletauthdev/walletauth';
const pkg = join(prefix, 'lib/node_modules', packageName);
const executable = join(prefix, 'bin/walletauth');
const skill = 'skills/walletauth';
const references = ['SKILL.md', 'LICENSE', 'references/workflow.md'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const run = (args, options = {}) => execFileSync(executable, args, { encoding: 'utf8', ...options });
const json = (args, options) => JSON.parse(run(args, options));

await test('installs only the reviewed inventory from a local tarball and creates no protected state', async () => {
  const manifest = JSON.parse(await readFile(join(pkg, 'package.json')));
  assert.equal(manifest.name, packageName);
  assert.deepEqual(manifest.bin, { walletauth: 'src/walletauth.mjs' });
  assert.notEqual(manifest.private, true);
  assert.deepEqual(manifest.publishConfig, { registry: 'https://registry.npmjs.org/', access: 'public' });
  assert.equal(manifest.homepage, 'https://github.com/WalletAuthDev/cli');
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies', 'scripts']) {
    assert.equal(Object.hasOwn(manifest, field), false);
  }
  assert.deepEqual(execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' }).trim().split('\n').sort(), [
    'LICENSE', 'bundle/LICENSE', 'bundle/agent-cli.mjs', 'bundle/manifest.json', 'bundle/third-party.txt',
    'compatibility.json', 'package.json', ...references.map(file => skill + '/' + file),
    'src/install-skill.mjs', 'src/local-tarball.mjs', 'src/walletauth.mjs',
  ].map(file => 'package/' + file).sort());
  assert.equal(sha(await readFile(tarball)), sha256);
  assert.match(await readFile(join(pkg, 'bundle/third-party.txt'), 'utf8'), /# viem@/);
  await assert.rejects(access(join(prefix, 'bin/agent-auth')), { code: 'ENOENT' });
  await assert.rejects(access(process.env.XDG_STATE_HOME), { code: 'ENOENT' });
});

await test('supports version, help, doctor, and rejects tampered artifacts or mismatched skill versions', async () => {
  const manifest = JSON.parse(await readFile(join(pkg, 'bundle/manifest.json')));
  const metadata = JSON.parse(await readFile(join(pkg, 'compatibility.json')));
  assert.match(manifest.commit, /^[a-f0-9]{40}$/);
  assert.equal(sha(await readFile(join(pkg, 'bundle/manifest.json'))), metadata.manifestSha256);
  for (const [file, digest] of Object.entries(manifest.files)) {
    assert.equal(sha(await readFile(join(pkg, 'bundle', file))), digest);
  }
  assert.equal(run(['--version']).trim(), metadata.cli);
  const help = run(['--help']);
  const workflow = await readFile(join(pkg, skill, 'references/workflow.md'), 'utf8');
  for (const command of ['init', 'identity', 'login', 'token', 'request-id', 'iat', 'create', 'list', 'get', 'update', 'delete', 'logout']) {
    assert.match(help, new RegExp(`\\b${command}\\b`));
    assert.match(workflow, new RegExp('`' + command + '\\b'));
  }
  assert.equal(json(['doctor', '--skill-version', metadata.skill]).status, 'success');
  assert.throws(() => run(['doctor', '--skill-version', 'different'], { stdio: 'pipe' }), /skill requires CLI/);
  assert.throws(() => run(['doctor'], { env: { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED: '0' }, stdio: 'pipe' }), /Unset NODE_TLS/);
  const tampered = await mkdtemp(join(process.cwd(), 'tampered-'));
  await cp(pkg, tampered, { recursive: true });
  await writeFile(join(tampered, 'bundle/agent-cli.mjs'), 'throw new Error("Must not run")');
  assert.throws(() => execFileSync(process.execPath, [join(tampered, 'src/walletauth.mjs'), 'doctor'], { stdio: 'pipe' }), /artifact digest mismatch/);
  await assert.rejects(access(join(process.env.XDG_STATE_HOME, 'walletgate/agent-auth/identity.json')), { code: 'ENOENT' });
});

await test('sets up the exact skill in each explicit scope and rejects unrelated skills and a substituted tarball', async () => {
  const locations = {
    codex: { user: '.agents/skills', project: '.agents/skills' },
    'claude-code': { user: '.claude/skills', project: '.claude/skills' },
    openclaw: { user: '.openclaw/skills', project: 'skills' },
  };
  const project = await mkdtemp(join(process.cwd(), 'project-'));
  for (const [agent, roots] of Object.entries(locations)) {
    for (const [scope, base] of Object.entries(roots)) {
      const path = join(scope === 'user' ? process.env.HOME : project, base, 'walletauth');
      const args = ['setup', 'skills', '--agent', agent, '--scope', scope];
      assert.deepEqual(json(args, { cwd: project }), {
        status: 'success', version: run(['--version']).trim(), skill_path: path, scope, runtime: agent, skill_changed: true, cli_changed: false,
      });
      for (const file of references) assert.deepEqual(await readFile(join(path, file)), await readFile(join(pkg, skill, file)));
      assert.equal(json(args, { cwd: project }).skill_changed, false);
    }
  }
  const foreign = await mkdtemp(join(process.cwd(), 'foreign-'));
  const existing = join(foreign, '.agents/skills/walletauth');
  await mkdir(existing, { recursive: true });
  await writeFile(join(existing, 'SKILL.md'), 'Unmanaged skill');
  const args = ['setup', 'skills', '--agent', 'codex', '--scope', 'project'];
  assert.throws(() => run(args, { cwd: foreign, stdio: 'pipe' }), /unrelated or modified/);
  assert.equal(await readFile(join(existing, 'SKILL.md'), 'utf8'), 'Unmanaged skill');
  const setup = ['setup', '--agent', 'codex', '--scope', 'project', '--tarball', tarball];
  assert.throws(() => run([...setup, '--sha256', '0'.repeat(64)], { cwd: project, stdio: 'pipe' }), /tarball digest mismatch/);
  assert.equal(json([...setup, '--sha256', sha256], { cwd: project }).cli_changed, true);
});
