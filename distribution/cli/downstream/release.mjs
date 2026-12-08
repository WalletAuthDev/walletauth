import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const repository = 'WalletAuthDev/cli';
export const sourceRepository = 'WalletAuthDev/walletauth';
export const signerWorkflow = sourceRepository + '/.github/workflows/release-cli.yml';
export const packageName = '@walletauthdev/walletauth';
const digest = data => createHash('sha256').update(data).digest('hex');
const sha = /^[a-f0-9]{64}$/;
const commit = /^[a-f0-9]{40}$/;
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const gh = args => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });

export async function inspectCandidate(directory, { source, version, run, hash }) {
  if (!commit.test(source) || !stableVersion.test(version) || !/^[1-9]\d*$/.test(run) || !sha.test(hash)) {
    throw new Error('Invalid candidate selection. Use the reviewed source, version, run ID and digest.');
  }
  const tarball = 'walletauthdev-walletauth-' + version + '.tgz';
  const names = [tarball, 'checksums.sha256', 'license.txt', 'sbom.spdx.json', 'security.json'];
  const expected = [...names, 'release.json'].sort();
  if (JSON.stringify((await readdir(directory)).sort()) !== JSON.stringify(expected)) {
    throw new Error('Candidate inventory is incomplete or unexpected.');
  }
  for (const name of expected) {
    if (!(await lstat(join(directory, name))).isFile()) throw new Error('Candidate assets must be regular files.');
  }
  const manifest = JSON.parse(await readFile(join(directory, 'release.json'), 'utf8'));
  if (manifest.schema !== 1 || manifest.sourceRepository !== sourceRepository || manifest.workflow !== signerWorkflow ||
      manifest.source !== source || manifest.version !== version || manifest.run !== run || manifest.tag !== 'v' + version ||
      manifest.package !== packageName || manifest.executable !== 'walletauth' ||
      manifest.files?.[tarball] !== hash ||
      JSON.stringify(Object.keys(manifest.files ?? {}).sort()) !== JSON.stringify(names.sort())) {
    throw new Error('Candidate does not match the reviewed selection.');
  }
  const hashes = { ...manifest.files, 'release.json': digest(await readFile(join(directory, 'release.json'))) };
  for (const [file, value] of Object.entries(hashes)) {
    if (digest(await readFile(join(directory, file))) !== value) throw new Error('Asset digest mismatch: ' + file);
  }
  return { tag: manifest.tag, tarball, hashes };
}

export function classifyRelease(release, expected, target) {
  if (!release) return { phase: 'absent', missing: Object.keys(expected) };
  if (!release.published_at && !release.draft) throw new Error('Release status is ambiguous.');
  if (target !== release.target_commitish) throw new Error('Release target differs from the reviewed downstream revision.');
  const missing = new Set(Object.keys(expected));
  for (const asset of release.assets) {
    if (!missing.delete(asset.name) || asset.state !== 'uploaded' || asset.digest !== 'sha256:' + expected[asset.name]) {
      throw new Error('Remote asset is unverified, substituted or unexpected: ' + asset.name);
    }
  }
  if (!release.draft && missing.size) throw new Error('Public GitHub release is incomplete. Preserve its published bytes.');
  return { phase: release.draft ? 'draft' : 'public', missing: [...missing] };
}

export function publicationState(github, npm) {
  if (github === 'public' && npm === 'public') return 'complete';
  return github === 'public' || npm === 'public' ? 'partial' : 'pending';
}

async function inspectNpm(version, expected) {
  const registry = 'https://registry.npmjs.org';
  const response = await fetch(registry + '/' + encodeURIComponent(packageName) + '/' + version, {
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return 'unavailable';
  if (!response.ok) throw new Error('The npm registry state is ambiguous. Recheck before retrying publication.');
  const info = await response.json();
  if (info.name !== packageName || info.version !== version) throw new Error('The npm package identity differs.');
  const url = new URL(info.dist?.tarball);
  if (url.origin !== registry || url.username || url.password) {
    throw new Error('The npm tarball URL does not identify the official registry.');
  }
  const artifact = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!artifact.ok || !artifact.body) throw new Error('The npm tarball cannot be verified.');
  const hash = createHash('sha256');
  let size = 0;
  for await (const chunk of artifact.body) {
    size += chunk.byteLength;
    if (size > 8 * 1024 * 1024) throw new Error('The npm tarball exceeds the candidate size limit.');
    hash.update(chunk);
  }
  if (hash.digest('hex') !== expected) throw new Error('The published npm bytes differ from the reviewed candidate.');
  return 'public';
}

function findRelease(tag) {
  return JSON.parse(gh(['api', '--paginate', '--slurp', 'repos/' + repository + '/releases?per_page=100']))
    .flat().find(release => release.tag_name === tag);
}

function verifyAttestations(directory, asset, source) {
  for (const file of [asset, 'release.json']) {
    gh(['attestation', 'verify', join(directory, file), '--repo', sourceRepository,
      '--signer-workflow', signerWorkflow, '--source-ref', 'refs/heads/main',
      '--source-digest', source, '--deny-self-hosted-runners']);
  }
}

async function writeRelease(mode, directory, selection, target) {
  if (!commit.test(target)) throw new Error('Select the exact downstream workflow revision.');
  const { tag, tarball, hashes } = await inspectCandidate(directory, selection);
  verifyAttestations(directory, tarball, selection.source);
  const inspect = () => classifyRelease(findRelease(tag), hashes, target);
  let state = inspect();
  if (mode === 'prepare') {
    if (state.phase === 'absent') {
      const refs = JSON.parse(gh(['api', 'repos/' + repository + '/git/matching-refs/tags/' + tag]));
      if (refs.some(ref => ref.ref === 'refs/tags/' + tag)) throw new Error('The Git tag already exists outside the reviewed release.');
      gh(['release', 'create', tag, '--repo', repository, '--draft', '--target', target,
        '--title', 'WalletAuth CLI ' + selection.version,
        '--notes', 'Reviewed source: ' + sourceRepository + '@' + selection.source + '\nSHA-256: ' + selection.hash]);
      state = inspect();
      if (state.phase !== 'draft') throw new Error('Draft creation is unconfirmed. Inspect the remote state before retrying.');
    }
    if (state.missing.length) {
      gh(['release', 'upload', tag, '--repo', repository, ...state.missing.map(file => join(directory, file))]);
    }
    state = inspect();
    if (state.phase === 'absent' || state.missing.length) throw new Error('Release assets are incomplete. Reconcile the draft before continuing.');
  } else {
    if (state.phase === 'absent' || state.missing.length) throw new Error('A complete verified draft is required.');
    if (state.phase === 'draft') gh(['release', 'edit', tag, '--repo', repository, '--draft=false']);
    state = inspect();
    if (state.phase !== 'public') throw new Error('Publication is unconfirmed. Inspect the remote state before retrying.');
  }
  if (state.phase === 'public') {
    const downloaded = await mkdtemp(join(tmpdir(), 'walletauth-published-'));
    try {
      gh(['release', 'download', tag, '--repo', repository, '--dir', downloaded, '--pattern', '*']);
      const actual = await inspectCandidate(downloaded, selection);
      if (actual.hashes['release.json'] !== hashes['release.json']) throw new Error('Published manifest differs from the reviewed artifact.');
    } finally {
      await rm(downloaded, { force: true, recursive: true });
    }
  }
  console.log(JSON.stringify({ github: state.phase, repository, tag, digest: selection.hash }));
}

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    source: { type: 'string' }, version: { type: 'string' }, run: { type: 'string' },
    hash: { type: 'string' }, target: { type: 'string' },
  } });
  const [mode, dir] = positionals;
  if (positionals.length !== 2 || !['verify', 'prepare', 'publish', 'status'].includes(mode)) {
    throw new Error('Use verify|prepare|publish|status DIRECTORY with --source, --version, --run and --hash. Release inspection and writes require --target.');
  }
  if (mode === 'verify') {
    const candidate = await inspectCandidate(resolve(dir), values);
    verifyAttestations(resolve(dir), candidate.tarball, values.source);
  } else if (mode === 'status') {
    const candidate = await inspectCandidate(resolve(dir), values);
    verifyAttestations(resolve(dir), candidate.tarball, values.source);
    const github = classifyRelease(findRelease(candidate.tag), candidate.hashes, values.target).phase;
    const npm = await inspectNpm(values.version, values.hash);
    console.log(JSON.stringify({ github, npm, publication: publicationState(github, npm) }));
  } else {
    await writeRelease(mode, resolve(dir), values, values.target);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(); }
  catch (error) {
    // CLI diagnostics must not print the environment or untrusted remote response contents.
    console.error(error.status ? 'GitHub command failed. Reconcile the remote state before retrying.' : error.message);
    process.exitCode = 1;
  }
}
