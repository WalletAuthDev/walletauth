import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const statePath = '.walletauth-sync.json';
const manifestPath = 'distribution/cli/sync-manifest.json';
const safePath = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/;
const credential = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\b(?:ghp_|github_pat_|npm_)[A-Za-z0-9_]{30,}\b|\b(?:sk-live-|sk-proj-)[A-Za-z0-9_-]{25,}\b/;
const workflowNames = ['publish-coordinated.yml', 'reconcile-release.yml'];
const workflowRule = rule => workflowNames.some(name => rule?.source === 'distribution/cli/downstream/' + name &&
  rule.target === '.github/workflows/' + name && rule.delete === false);
const validPath = value => typeof value === 'string' && safePath.test(value);
const validDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const commitSha = /^[a-f0-9]{40}$/;
const within = (file, prefix) => file === prefix || file.startsWith(prefix + '/');
const overlaps = (a, b) => within(a, b) || within(b, a);
const git = (root, ...args) => execFileSync('git', args, { cwd: root, maxBuffer: 8 * 1024 * 1024 });

function validatePolicy(policy) {
  if (policy.version !== 1 || policy.targetRepository !== 'WalletAuthDev/cli' ||
      !Array.isArray(policy.paths) || !policy.paths.length || !Array.isArray(policy.preserve) ||
      !policy.preserve.includes('.github') ||
      policy.preserve.some(path => path !== '.github' && !validPath(path))) {
    throw new Error('Invalid synchronization manifest.');
  }

  for (const [index, rule] of policy.paths.entries()) {
    const isWorkflow = workflowRule(rule);
    if (!validPath(rule.source) || (!isWorkflow && !validPath(rule.target)) || typeof rule.delete !== 'boolean' ||
        (rule.adoptSha256 !== undefined && (!isWorkflow || !validDigest(rule.adoptSha256))) ||
        policy.preserve.some(path => overlaps(path, rule.target) && !(path === '.github' && isWorkflow)) ||
        policy.paths.slice(0, index).some(other => overlaps(other.target, rule.target))) {
      throw new Error('Invalid or overlapping synchronization path. Check the manifest.');
    }
  }
}

async function inspectPath(path) {
  try { return await lstat(path); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

async function inspectFile(root, path) {
  const parts = path.split('/');
  let fullPath = root;
  for (const part of parts.slice(0, -1)) {
    fullPath = join(fullPath, part);
    const directory = await inspectPath(fullPath);
    if (!directory) return null;
    if (!directory.isDirectory()) throw new Error('Unsafe destination directory: ' + path);
  }
  fullPath = join(fullPath, parts.at(-1));
  const info = await inspectPath(fullPath);
  if (!info) return null;
  if (!info.isFile()) throw new Error('Unsafe destination file: ' + path);
  const bytes = await readFile(fullPath);
  return { bytes, sha256: sha256(bytes), mode: info.mode & 0o111 ? '100755' : '100644' };
}

function readSnapshot(root, commit, policy) {
  const files = new Map();
  for (const rule of policy.paths) {
    const entries = git(root, 'ls-tree', '-rz', '--full-tree', commit, '--', rule.source).toString('utf8').split('\0').filter(Boolean);
    if (!entries.length && !rule.delete) throw new Error('Required source path is missing: ' + rule.source);
    for (const entry of entries) {
      const match = /^(100644|100755) blob ([a-f\d]{40})\t(.+)$/.exec(entry);
      if (!match || !validPath(match[3]) || !within(match[3], rule.source) ||
          (workflowRule(rule) && (match[3] !== rule.source || match[1] !== '100644'))) {
        throw new Error('Unsupported entry in managed source: ' + rule.source);
      }
      const relative = rule.target + match[3].slice(rule.source.length);
      const bytes = git(root, 'cat-file', 'blob', match[2]);
      if (credential.test(bytes.toString('utf8'))) throw new Error('Possible credential material in managed file: ' + relative);
      files.set(relative, { bytes, sha256: sha256(bytes), mode: match[1] });
    }
  }
  return files;
}

const same = (a, b) => a?.sha256 === b?.sha256 && a?.mode === b?.mode;

async function replaceFile(root, path, file) {
  const target = join(root, path);
  if (!file) {
    await rm(target);
    return;
  }

  const parent = dirname(target);
  await mkdir(parent, { recursive: true });
  const temporary = join(parent, '.walletauth-sync-' + randomUUID());
  try {
    await writeFile(temporary, file.bytes, { flag: 'wx', mode: file.mode === '100755' ? 0o755 : 0o644 });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function synchronize(source, target, commit) {
  const sourceRoot = await realpath(source);
  const targetRoot = await realpath(target);
  if (overlaps(sourceRoot, targetRoot) || !commitSha.test(commit) ||
      git(targetRoot, 'rev-parse', '--show-toplevel').toString().trim() !== targetRoot ||
      git(sourceRoot, 'rev-parse', '--show-toplevel').toString().trim() !== sourceRoot ||
      git(sourceRoot, 'cat-file', '-t', commit).toString().trim() !== 'commit') {
    throw new Error('Use separate Git checkouts and an immutable source commit.');
  }
  if (git(targetRoot, 'status', '--porcelain=v1', '--untracked-files=all').length) {
    throw new Error('Downstream checkout must be clean.');
  }

  const policy = JSON.parse(git(sourceRoot, 'show', commit + ':' + manifestPath));
  validatePolicy(policy);
  const desired = readSnapshot(sourceRoot, commit, policy);
  const stateFile = await inspectFile(targetRoot, statePath);
  const previous = stateFile ? JSON.parse(stateFile.bytes) : null;
  if (previous && (previous.version !== 1 || !commitSha.test(previous.upstream) ||
      previous.repository !== policy.targetRepository || !previous.files ||
      typeof previous.files !== 'object' || Array.isArray(previous.files))) {
    throw new Error('Invalid downstream synchronization record.');
  }
  if (previous) {
    try { git(sourceRoot, 'merge-base', '--is-ancestor', previous.upstream, commit); }
    catch { throw new Error('Source commit does not descend from the downstream synchronization record.'); }
  }
  const recorded = new Map(Object.entries(previous?.files ?? {}));
  const edits = [];
  const next = new Map();
  const paths = [...new Set([...recorded.keys(), ...desired.keys()])].sort();
  for (const path of paths) {
    const rule = policy.paths.find(rule => within(path, rule.target));
    const old = recorded.get(path);
    const incoming = desired.get(path);
    if (!rule || (!validPath(path) && !(workflowRule(rule) && path === rule.target)) ||
        (recorded.has(path) && (!validDigest(old?.sha256) || !['100644', '100755'].includes(old.mode)))) {
      throw new Error('Unrecognized managed path: ' + path);
    }
    const current = await inspectFile(targetRoot, path);
    if (old && !same(old, current)) throw new Error('Downstream changed managed path: ' + path);
    const matchesAdoption = rule.adoptSha256 && current?.sha256 === rule.adoptSha256 && current.mode === incoming?.mode;
    if (!old && current && !same(current, incoming) && !matchesAdoption) {
      throw new Error('Unmanaged downstream file would be replaced: ' + path);
    }
    if (!incoming && !rule.delete) throw new Error('Managed deletion is not authorized: ' + path);
    if (incoming) next.set(path, { sha256: incoming.sha256, mode: incoming.mode });
    if (!same(current, incoming)) edits.push({ path, current, incoming });
  }

  const files = Object.fromEntries(next);
  if (!edits.length && previous && JSON.stringify(previous.files) === JSON.stringify(files)) {
    return { changed: false, upstream: previous.upstream };
  }
  const stateBytes = Buffer.from(JSON.stringify({ version: 1, repository: policy.targetRepository, upstream: commit, files }, null, 2) + '\n');
  edits.push({ path: statePath, current: stateFile, incoming: { bytes: stateBytes, mode: '100644' } });
  const applied = [];
  try {
    for (const edit of edits) {
      await replaceFile(targetRoot, edit.path, edit.incoming);
      applied.push(edit);
    }
  } catch (error) {
    const rollback = [];
    for (const edit of applied.reverse()) {
      try { await replaceFile(targetRoot, edit.path, edit.current); }
      catch (rollbackError) { rollback.push(rollbackError); }
    }
    if (rollback.length) throw new AggregateError([error, ...rollback], 'Synchronization failed. Use a fresh downstream checkout.');
    throw error;
  }
  return { changed: true, upstream: commit, paths: edits.map(edit => edit.path) };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [source, target, commit] = process.argv.slice(2);
  if (process.argv.length !== 5) throw new Error('Usage: sync-source.mjs SOURCE_REPO TARGET_REPO SOURCE_SHA');
  console.log(JSON.stringify(await synchronize(source, target, commit)));
}
