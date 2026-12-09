import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const distribution = fileURLToPath(new URL('../', import.meta.url));
const project = JSON.parse(await readFile(join(repo, 'package.json'), 'utf8'));
const standalone = project.private === true && project.name === 'walletauth-cli';
const root = await mkdtemp(join(tmpdir(), 'walletauth-verify-'));
const client = join(root, 'client');
try {
  const home = join(client, 'home');
  const prefix = join(client, 'prefix');
  const state = join(client, 'state');
  const npmUserConfig = join(client, 'npm-user');
  const npmGlobalConfig = join(client, 'npm-global');
  await mkdir(home, { recursive: true, mode: 0o700 });
  await Promise.all([writeFile(npmUserConfig, ''), writeFile(npmGlobalConfig, '')]);
  // A clean, anonymous client with no registries, settings, or runtime state
  // inherited from the outside process. Node and util-linux remain on PATH.
  const env = {
    PATH: process.env.PATH, HOME: home, XDG_STATE_HOME: state,
    npm_config_prefix: prefix, npm_config_cache: join(client, 'empty-cache'),
    npm_config_userconfig: npmUserConfig, npm_config_globalconfig: npmGlobalConfig,
    npm_config_offline: 'true', npm_config_ignore_scripts: 'true',
  };
  const supplied = process.argv[2];
  let tarball, sha256;
  if (supplied) {
    tarball = resolve(supplied);
    sha256 = createHash('sha256').update(await readFile(tarball)).digest('hex');
  } else {
    const output = execFileSync(process.execPath, [join(distribution, 'scripts/pack.mjs'), root], {
      encoding: 'utf8', cwd: client, env,
    });
    process.stdout.write(output);
    ({ tarball, sha256 } = JSON.parse(output));
  }
  execFileSync('npm', ['install', '--global', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', tarball], {
    cwd: client, env, stdio: 'inherit',
  });
  const executable = join(prefix, 'bin/walletauth');
  const tests = [join(distribution, 'tests/distribution.test.mjs')];
  if (!standalone) tests.push(join(distribution, 'tests/release.test.mjs'));
  execFileSync(process.execPath, ['--test', ...tests], {
    cwd: client, env: { ...env, WALLETAUTH_TEST_PREFIX: prefix, WALLETAUTH_TEST_TARBALL: tarball,
      WALLETAUTH_TEST_SHA256: sha256, WALLETAUTH_TEST_PACKAGE: standalone ? 'walletauth-cli' : '@walletauthdev/walletauth' },
    stdio: 'inherit',
  });
  if (standalone) {
    const installed = execFileSync(executable, ['--version'], { cwd: client, env, encoding: 'utf8' });
    const onDemand = execFileSync('npm', ['exec', '--offline', '--ignore-scripts', '--yes',
      '--package=' + tarball, '--', 'walletauth', '--version'], { cwd: client, env: { ...env, PATH: process.env.PATH }, encoding: 'utf8' });
    if (onDemand !== installed) throw new Error('Offline npm exec reported a different version.');
    console.log('Verified offline npm exec: ' + onDemand.trim());
  } else {
    execFileSync('npm', ['test', '--', 'tests/app/agent-distribution.test.ts', 'tests/app/agent-cli.test.ts'], {
      cwd: repo, env: { ...process.env, AGENT_AUTH_TEST_EXECUTABLE: executable }, stdio: 'inherit',
    });
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
