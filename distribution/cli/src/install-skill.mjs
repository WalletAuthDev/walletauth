import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { verifiedLocalTarball } from './local-tarball.mjs';

const locations = {
  codex: { user: '.agents/skills', project: '.agents/skills' },
  'claude-code': { user: '.claude/skills', project: '.claude/skills' },
  openclaw: { user: '.openclaw/skills', project: 'skills' },
};
const references = ['SKILL.md', 'LICENSE', 'references/workflow.md'];
const stateFile = '.walletauth-install.json';
const sha = value => createHash('sha256').update(value).digest('hex');
const info = path => lstat(path).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return undefined;
});

function location(agent, scope) {
  if (!Object.hasOwn(locations, agent) || !['user', 'project'].includes(scope)) {
    throw new Error('Choose --agent codex, claude-code or openclaw and --scope user or project.');
  }
  if (agent === 'openclaw' && scope === 'user' && process.env.OPENCLAW_STATE_DIR) {
    const state = process.env.OPENCLAW_STATE_DIR;
    if (!isAbsolute(state)) throw new Error('Use an absolute OPENCLAW_STATE_DIR.');
    return join(state, 'skills');
  }
  return join(scope === 'user' ? homedir() : process.cwd(), locations[agent][scope]);
}

async function directories(path) {
  for (let current = path; current !== dirname(current); current = dirname(current)) {
    const stat = await info(current);
    if (stat && !stat.isDirectory()) throw new Error('Skill installation refuses non-directories and symlinks.');
  }
}

async function verifyExisting(destination, content) {
  await directories(destination);
  if (!await info(destination)) return false;
  const entries = (await readdir(destination)).sort();
  const reference = join(destination, 'references');
  await directories(reference);
  if (!['LICENSE', 'SKILL.md', 'references'].every(name => entries.includes(name)) ||
      entries.length !== (entries.includes(stateFile) ? 4 : 3) ||
      !await info(reference) || (await readdir(reference)).join(',') !== 'workflow.md') {
    throw new Error('An unrelated or modified walletauth skill is already installed. Choose a different scope or move it explicitly.');
  }

  const files = {};
  for (const path of references) {
    const file = join(destination, path);
    if (!(await info(file))?.isFile()) throw new Error('Skill installation refuses unexpected files and symlinks.');
    files[path] = sha(await readFile(file));
  }
  const identical = references.every(path => files[path] === sha(content[path]));
  const markerPath = join(destination, stateFile);
  const markerStat = await info(markerPath);
  if (!markerStat && identical) return true;
  if (markerStat && !markerStat.isFile()) throw new Error('Skill installation refuses unexpected files and symlinks.');
  let marker;
  if (markerStat) {
    try { marker = JSON.parse(await readFile(markerPath, 'utf8')); } catch { /* reject below */ }
  }
  const version = /^  version: "([^"]+)"$/m.exec(await readFile(join(destination, 'SKILL.md'), 'utf8'))?.[1];
  if (!version || marker?.schema !== 1 || marker.version !== version ||
      !references.every(path => marker.files?.[path] === files[path])) {
    throw new Error('An unrelated or modified walletauth skill is already installed. Inspect the existing files.');
  }
  return identical;
}

function runNpm(args, error, options = {}) {
  const result = spawnSync('npm', args, {
    encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'ignore'], ...options,
  });
  if (result.status !== 0) throw new Error(error);
  return result.stdout.trim();
}

function requireNpm() {
  const version = runNpm(['--version'], 'Install npm >=10 and make it executable on PATH.');
  if (!/^\d+\.\d+\.\d+$/.test(version) || Number(version.split('.')[0]) < 10) throw new Error('Install npm >=10 and make it executable on PATH.');
}

async function samePackage(directory, root, pkg) {
  try {
    const matches = await Promise.all(['package.json', ...pkg.files].map(async file =>
      (await readFile(join(directory, file))).equals(await readFile(new URL(file, root)))));
    return matches.every(Boolean);
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function installCli(root, options, pkg) {
  const globalRoot = runNpm(['root', '--global'], 'Could not resolve the user npm installation prefix.');
  if (!options.tarball && !options.sha256 && await samePackage(join(globalRoot, pkg.name), root, pkg)) return false;

  const content = await verifiedLocalTarball(options.tarball, options.sha256);
  const staging = await mkdtemp(join(tmpdir(), 'walletauth-cli-'));
  try {
    const tarball = join(staging, 'walletauth-' + pkg.version + '.tgz');
    await writeFile(tarball, content, { mode: 0o600 });
    const install = ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund'];
    runNpm([...install, '--prefix', staging, tarball], 'Could not inspect the selected CLI tarball.');
    if (!await samePackage(join(staging, 'node_modules', pkg.name), root, pkg)) {
      throw new Error('The selected tarball does not match this WalletAuth CLI and skill.');
    }
    runNpm([...install, '--global', tarball], 'Could not install the selected CLI. Check the user-writable npm prefix.');
    return true;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export async function installSkill(root, options, pkg) {
  const directory = resolve(location(options.agent, options.scope));
  const destination = join(directory, 'walletauth');
  const content = Object.fromEntries(await Promise.all(references.map(async path =>
    [path, await readFile(new URL('skills/walletauth/' + path, root))])));

  if (options['install-cli']) requireNpm();
  if (!content['SKILL.md'].toString().startsWith('---\nname: walletauth\n') ||
      !content['SKILL.md'].toString().includes('\nmetadata:\n  version: "' + pkg.version + '"\n---\n')) {
    throw new Error('The packaged Skill does not match the CLI version. Check the reviewed release.');
  }
  await directories(directory);
  await mkdir(directory, { recursive: true });
  const lock = join(directory, '.walletauth-installing');
  try {
    await mkdir(lock, { mode: 0o700 });
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('Another WalletAuth setup is active or was interrupted in this skills directory.');
    throw error;
  }
  const backup = join(directory, '.walletauth-previous');
  let cliChanged = false;
  try {
    if (await info(backup)) throw new Error('WalletAuth setup found a retained backup. Inspect it before retrying.');
    const already = await verifyExisting(destination, content);
    if (options['install-cli']) cliChanged = await installCli(root, options, pkg);
    if (!already) {
      const stage = await mkdtemp(join(lock, 'stage-'));
      await mkdir(join(stage, 'references'));
      for (const path of references) await writeFile(join(stage, path), content[path]);
      await writeFile(join(stage, stateFile), JSON.stringify({
        schema: 1, version: pkg.version,
        files: Object.fromEntries(references.map(path => [path, sha(content[path])])),
      }) + '\n');
      const replacing = Boolean(await info(destination));
      if (replacing) await rename(destination, backup);
      try {
        await rename(stage, destination);
      } catch (error) {
        if (replacing) await rename(backup, destination);
        throw error;
      }
      if (replacing) await rm(backup, { recursive: true });
    }
    return { skill_path: destination, scope: options.scope, runtime: options.agent, skill_changed: !already, cli_changed: cliChanged };
  } catch (error) {
    if (cliChanged) throw new Error('The CLI was installed but skill setup is incomplete. Check the skill destination, then retry setup.', { cause: error });
    throw error;
  } finally {
    await rm(lock, { recursive: true });
  }
}
