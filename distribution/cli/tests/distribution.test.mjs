import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, cp, mkdir, mkdtemp, readFile, readdir, readlink, symlink, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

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
const execute = promisify(execFile);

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

await test('honors only absolute OpenClaw user overrides and checks flock before writing', async () => {
  const cwd = await mkdtemp(join(process.cwd(), 'override-'));
  const args = ['setup', 'skills', '--agent', 'openclaw', '--scope', 'user'];
  const env = { ...process.env, OPENCLAW_STATE_DIR: 'relative' };
  assert.throws(() => run(args, { cwd, env, stdio: 'pipe' }), /absolute OPENCLAW_STATE_DIR/);
  assert.deepEqual(await readdir(cwd), []);
  env.OPENCLAW_STATE_DIR = join(cwd, 'gateway');
  await writeFile(join(cwd, 'flock'), '#!/bin/sh\necho util-linux\n', { mode: 0o700 });
  assert.throws(() => run(args, { cwd, env: { ...env, PATH: cwd + ':' + env.PATH }, stdio: 'pipe' }), /-w and -E/);
  assert.deepEqual(await readdir(cwd), ['flock']);
  const path = join(cwd, 'gateway/skills/walletauth');
  assert.equal(json(args, { cwd, env }).skill_path, path);
  for (const file of references) assert.deepEqual(await readFile(join(path, file)), await readFile(join(pkg, skill, file)));
});

const setupProject = ['setup', 'skills', '--agent', 'codex', '--scope', 'project'];
await test('preserves active locks, backups, symlinks and edited managed files', async () => {
  const cwd = await mkdtemp(join(process.cwd(), 'conflicts-'));
  const path = json(setupProject, { cwd }).skill_path;
  const refuse = message => assert.throws(() => run(setupProject, { cwd, stdio: 'pipe' }), message);
  for (const [file, error] of [['../.walletauth-installing', /active/], ['../.walletauth-previous', /retained backup/],
    ['custom.md', /unrelated/]]) {
    const entry = join(path, file);
    await writeFile(entry, 'keep');
    refuse(error);
    assert.equal(await readFile(entry, 'utf8'), 'keep');
    await unlink(entry);
  }
  const marker = join(path, '.walletauth-install.json');
  const original = await readFile(marker);
  await unlink(marker);
  await symlink('LICENSE', marker);
  refuse(/symlinks/);
  assert.equal(await readlink(marker), 'LICENSE');
  await unlink(marker);
  await writeFile(marker, original);
  await writeFile(join(path, 'LICENSE'), 'custom');
  refuse(/modified/);
  assert.equal(await readFile(join(path, 'LICENSE'), 'utf8'), 'custom');
});

await test('installation and local checks isolate inherited discovery and preserve private state', async t => {
  let requests = 0;
  const server = createServer((_request, response) => { requests++; response.writeHead(503).end(); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const version = run(['--version']).trim();
  for (const online of [true, false]) {
    if (!online) await new Promise(resolve => server.close(resolve));
    const cwd = await mkdtemp(join(process.cwd(), 'local-'));
    const env = { ...process.env, AGENT_AUTH_ORIGIN: origin, XDG_STATE_HOME: join(cwd, 'private') };
    const runtime = join(env.XDG_STATE_HOME, 'walletgate/agent-auth');
    await mkdir(runtime, { recursive: true, mode: 0o700 });
    await writeFile(join(runtime, 'identity.json'), 'preserve', { mode: 0o600 });
    const cli = async args => (await execute(executable, args, { cwd, env })).stdout;
    const { skill_path } = JSON.parse(await cli(setupProject));
    const snapshot = async () => Promise.all((await readdir(cwd, { recursive: true, withFileTypes: true }))
      .filter(entry => entry.isFile()).map(async entry => {
        const file = join(entry.parentPath, entry.name);
        return [file, sha(await readFile(file))];
      }));
    const before = await snapshot();
    // A strict check runs only --version and reads the installed release files.
    assert.equal((await cli(['--version'])).trim(), version);
    for (const file of references) assert.deepEqual(await readFile(join(skill_path, file)), await readFile(join(pkg, skill, file)));
    const entry = await readFile(join(skill_path, 'SKILL.md'), 'utf8');
    assert.equal(/^  version: "([^"]+)"$/m.exec(entry)[1], version);
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(await readdir(runtime), ['identity.json']);
    const { stdout } = await execute('env', ['-u', 'AGENT_AUTH_ORIGIN', executable, 'doctor', '--skill-version', version], { cwd, env });
    assert.deepEqual(JSON.parse(stdout), { status: 'success', version });
    assert.deepEqual((await readdir(runtime)).sort(), ['identity.json', 'runtime.lock']);
    assert.equal(await readFile(join(runtime, 'identity.json'), 'utf8'), 'preserve');
    assert.equal(requests, 0);
  }
});

if (packageName === 'walletauth-cli') {
  await test('installs the exact candidate over a fixture URL and checks the public discovery contract', async () => {
    const client = await mkdtemp(join(process.cwd(), 'url-client-'));
    const artifact = await readFile(tarball);
    assert.equal(sha(artifact), sha256);
    const env = { ...process.env, npm_config_prefix: client,
      npm_config_offline: 'false', npm_config_cache: join(client, 'cache'), XDG_STATE_HOME: join(client, 'wallet-state') };
    let compatible = true;
    const requests = [];
    const server = createServer((request, response) => {
      if (request.url === '/candidate.tgz') return response.end(artifact);
      if (request.url !== '/api/auth/.well-known/openid-configuration') {
        response.writeHead(404).end();
        return;
      }
      requests.push({ auth: request.headers.authorization, cookie: request.headers.cookie });
      const origin = 'http://' + request.headers.host;
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
        issuer: origin + '/api/auth',
        token_endpoint: origin + (compatible ? '/api/auth/oauth2/token' : '/other/token'),
        revocation_endpoint: origin + '/api/auth/oauth2/revoke',
        grant_types_supported: ['urn:walletgate:oauth:grant-type:wallet-session'],
      }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const origin = 'http://127.0.0.1:' + server.address().port;
      await execute('npm', ['install', '--global', '--ignore-scripts', '--no-audit', '--no-fund',
        '--allow-remote=root', '--allow-git=none', origin + '/candidate.tgz'], { cwd: client, env });
      const installed = join(client, 'lib/node_modules/walletauth-cli');
      for (const relative of ['src/walletauth.mjs', 'bundle/agent-cli.mjs', 'skills/walletauth/SKILL.md']) {
        assert.deepEqual(await readFile(join(installed, relative)), await readFile(join(pkg, relative)));
      }
      const executable = join(client, 'bin/walletauth');
      const check = () => execute(executable, ['doctor', '--origin', origin], { cwd: client, env });
      assert.equal(JSON.parse((await check()).stdout).issuer, origin + '/api/auth');
      compatible = false;
      await assert.rejects(check(), /compatibility check failed/i);
      assert.deepEqual(requests, [
        { auth: undefined, cookie: undefined }, { auth: undefined, cookie: undefined },
      ]);
      await assert.rejects(access(join(env.XDG_STATE_HOME, 'walletgate/agent-auth/identity.json')), { code: 'ENOENT' });
    } finally {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  });
}
