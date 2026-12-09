import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { reconcile } from './reconcile-release.mjs';
import { verifyStandaloneCandidate, versionBump } from './standalone-candidate.mjs';

const publishedRoot = 'skills/walletauth';
const recordPath = 'skills/walletauth-release.json';
const inventory = ['LICENSE', 'SKILL.md', 'references/workflow.md'];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const pretty = value => JSON.stringify(value, null, 2) + '\n';

async function inspectPath(path) {
  try { return await lstat(path); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

async function fileDigests(root, prefix = '') {
  const stat = await inspectPath(root);
  if (!stat) return {};
  if (!stat.isDirectory()) throw new Error('Unsafe Skill directory: ' + root);
  const result = {};
  for (const item of await readdir(root, { withFileTypes: true })) {
    const relative = prefix + item.name;
    const path = join(root, item.name);
    if (item.isDirectory()) {
      Object.assign(result, await fileDigests(path, relative + '/'));
    } else {
      if (!item.isFile() || !inventory.includes(relative)) throw new Error('Unexpected managed Skill path: ' + relative);
      result[relative] = digest(await readFile(path));
    }
  }
  return Object.fromEntries(Object.entries(result).sort(([left], [right]) => left.localeCompare(right, 'en')));
}

function nextRecord(manifest) {
  const tarball = 'walletauth-cli-' + manifest.version + '.tgz';
  return {
    schema: 1,
    version: manifest.version,
    repository: 'WalletAuthDev/cli',
    source: manifest.source,
    upstream: manifest.upstream,
    release: 'v' + manifest.version,
    tarballSha256: manifest.files[tarball],
    files: Object.fromEntries(inventory.map(path => [path, manifest.skill[path]])),
  };
}

export async function applySkillSnapshot(catalog, files, manifest) {
  const root = await realpath(catalog);
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  if (git('rev-parse', '--show-toplevel') !== root || git('status', '--porcelain=v1', '--untracked-files=all')) {
    throw new Error('Use a clean Skill catalog checkout.');
  }
  const parent = await inspectPath(join(root, 'skills'));
  if (parent && !parent.isDirectory()) throw new Error('Unsafe Skill catalog path.');
  const stat = await inspectPath(join(root, recordPath));
  if (stat && !stat.isFile()) throw new Error('Unsafe Skill publication record.');
  const current = await fileDigests(join(root, publishedRoot));
  const previous = stat ? JSON.parse(await readFile(join(root, recordPath), 'utf8')) : null;
  const next = nextRecord(manifest);
  if (inventory.some(path => !Buffer.isBuffer(files[path]) || digest(files[path]) !== next.files[path])) {
    throw new Error('Skill snapshot differs from the reviewed candidate.');
  }
  if (previous) {
    if (previous.schema !== 1 || previous.repository !== next.repository ||
        inventory.some(path => !/^[a-f0-9]{64}$/.test(previous.files?.[path]) || previous.files[path] !== current[path]) ||
        Object.keys(previous.files).length !== inventory.length) {
      throw new Error('Published Skill content differs from its record.');
    }
    if (!versionBump(previous.version, next.version)) {
      if (pretty(previous) !== pretty(next)) throw new Error('This Skill version already identifies a different release.');
      return { changed: false, version: next.version, catalogCommit: git('rev-parse', 'HEAD') };
    }
  } else if (Object.keys(current).length) {
    throw new Error('An unmanaged WalletAuth Skill already exists in the catalog.');
  }

  // The runner uses a fresh catalog checkout. A failed write never creates a
  // branch or opens a pull request.
  for (const relative of inventory) {
    const path = join(root, publishedRoot, relative);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, files[relative]);
  }
  await writeFile(join(root, recordPath), pretty(next));
  return { changed: true, version: next.version };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    source: { type: 'string' }, version: { type: 'string' }, run: { type: 'string' },
    hash: { type: 'string' }, receipt: { type: 'string' },
  } });
  if (positionals.length !== 2 || !values.receipt) throw new Error('Use CANDIDATE CATALOG with the reviewed selection and stage receipt.');
  const directory = resolve(positionals[0]);
  const publicStatus = await reconcile('public', directory, values, values.receipt);
  const manifest = await verifyStandaloneCandidate(directory, values);
  const tarball = join(directory, 'walletauth-cli-' + manifest.version + '.tgz');
  const files = Object.fromEntries(inventory.map(path => [path,
    execFileSync('tar', ['-xOzf', tarball, 'package/' + publishedRoot + '/' + path])]));
  const result = await applySkillSnapshot(positionals[1], files, manifest);
  console.log(JSON.stringify({ ...publicStatus, ...result,
    skill: result.changed ? 'promotion-pending' : 'verified',
    status: result.changed ? 'github-published' : 'complete' }));
}
