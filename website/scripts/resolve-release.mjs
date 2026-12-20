import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { verifyHostedCandidate, verifyPublishedNpm } from '../../distribution/cli/scripts/reconcile-release.mjs';

const policy = JSON.parse(await readFile(new URL('../sources/policy.json', import.meta.url)));
const registry = 'https://registry.npmjs.org';
const cliUrl = 'https://github.com/' + policy.cli;
const workflow = '.github/workflows/publish-coordinated.yml';
const skillFiles = ['LICENSE', 'SKILL.md', 'references/workflow.md'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = /^[a-f0-9]{64}$/;
const revision = /^[a-f0-9]{40}$/;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const require = (test, message) => { if (!test) throw new Error(message); };
const gh = (...args) => execFileSync('gh', args, { maxBuffer: 8 * 1024 * 1024, timeout: 90_000 });
const api = path => JSON.parse(gh('api', path));
const contents = (repo, path, ref) => {
  const item = api(`repos/${repo}/contents/${path}?ref=${ref}`);
  require(item.type === 'file' && item.encoding === 'base64', 'Unrecognized authoritative input');
  return Buffer.from(item.content, 'base64');
};

async function registryJson(path) {
  const response = await fetch(registry + path, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  require(response.ok, `npm metadata is unavailable (${response.status})`);
  return response.json();
}

export async function resolveRelease({ readApi = api, readContents = contents, readRegistry = registryJson,
  download = (tag, directory) => gh('release', 'download', tag, '--repo', policy.cli, '--dir', directory, '--pattern', '*'),
  verifyHosted = verifyHostedCandidate, verifyNpm = verifyPublishedNpm, withdrawn = policy.withdrawnVersions } = {}) {
  const catalogSHA = readApi(`repos/${policy.skill}/branches/main`).commit.sha;
  require(revision.test(catalogSHA), 'Invalid catalog revision');
  const record = JSON.parse(readContents(policy.skill, 'skills/walletauth-release.json', catalogSHA));
  const { version, source, upstream, tarballSha256: hash } = record;
  require(record.schema === 1 && record.repository === policy.cli && versionPattern.test(version)
    && record.release === 'v' + version && revision.test(source) && revision.test(upstream) && digest.test(hash),
  'Catalog record does not identify a coordinated release');
  if (withdrawn.includes(version)) {
    return { status: 'withdrawn', version, catalogSHA, message: `Version ${version} was withdrawn as a current recommendation.` };
  }
  const tree = readApi(`repos/${policy.skill}/git/trees/${catalogSHA}?recursive=1`);
  const root = 'skills/walletauth/';
  const catalogFiles = tree.tree.filter(entry => entry.path.startsWith(root) && entry.type !== 'tree');
  require(!tree.truncated && catalogFiles.length === skillFiles.length
    && catalogFiles.every(entry => entry.type === 'blob' && entry.mode === '100644'
      && skillFiles.includes(entry.path.slice(root.length))), 'Unexpected catalog Skill inventory');
  const checks = readApi(`repos/${policy.skill}/commits/${catalogSHA}/check-runs`).check_runs;
  require(checks.some(check => check.name === 'WalletAuth Skill verification' && check.app.slug === 'github-actions'
    && check.conclusion === 'success'), 'Catalog main verification is incomplete');
  const release = readApi(`repos/${policy.cli}/releases/tags/v${version}`);
  const tarball = `${policy.package}-${version}.tgz`;
  const assetNames = ['candidate.json', 'checksums.sha256', 'sbom.spdx.json', 'security.json', tarball].sort();
  require(!release.draft && !release.prerelease && release.published_at && release.target_commitish === source
    && JSON.stringify(release.assets.map(asset => asset.name).sort()) === JSON.stringify(assetNames),
  'The public GitHub release is incomplete or differs from the catalog record');
  const directory = await mkdtemp(join(tmpdir(), 'walletauth-site-release-'));
  try {
    await download('v' + version, directory);
    for (const asset of release.assets) {
      require(asset.state === 'uploaded' && 'sha256:' + sha256(await readFile(join(directory, asset.name))) === asset.digest,
        'GitHub release asset digest differs');
    }
    const candidate = JSON.parse(await readFile(join(directory, 'candidate.json')));
    const selection = { version, source, hash, run: candidate.run };
    const manifest = await verifyHosted(directory, selection);
    require(manifest.upstream === upstream && Object.keys(record.files).length === skillFiles.length,
      'Candidate source or catalog inventory differs');
    const mirror = {};
    for (const file of skillFiles) {
      const bytes = readContents(policy.skill, 'skills/walletauth/' + file, catalogSHA);
      require(sha256(bytes) === manifest.skill[file] && manifest.skill[file] === record.files[file],
        'Catalog Skill bytes differ from the candidate');
      mirror[file] = Buffer.from(bytes).toString('base64');
    }
    const npm = await readRegistry('/' + policy.package + '/' + version);
    const attestations = new URL(npm.dist.attestations.url);
    require(attestations.origin === registry && attestations.pathname.startsWith('/-/npm/v1/attestations/'),
      'Unexpected npm attestation URL');
    const bundle = (await readRegistry(attestations.pathname)).attestations.find(item => item.predicateType === 'https://slsa.dev/provenance/v1');
    const payload = JSON.parse(Buffer.from(bundle.bundle.dsseEnvelope.payload, 'base64')).predicate;
    const invocation = payload.runDetails.metadata.invocationId;
    const runMatch = invocation.match(/^https:\/\/github\.com\/WalletAuthDev\/cli\/actions\/runs\/([1-9][0-9]*)\/attempts\/1$/);
    require(runMatch, 'Unknown npm staging run');
    const run = readApi(`repos/${policy.cli}/actions/runs/${runMatch[1]}`);
    require(run.head_branch === 'main' && run.path === workflow && run.status === 'completed' && run.run_attempt === 1,
      'Unrecognized npm staging workflow');
    if (run.event === 'workflow_dispatch') {
      require(run.display_title === 'Recover candidate ' + selection.run, 'Recovery is for a different candidate');
      selection.staging = { event: run.event, run: runMatch[1], source: run.head_sha };
    } else {
      require(run.event === 'push' && runMatch[1] === selection.run && run.head_sha === source,
        'Registry provenance is for a different candidate');
    }
    require(await verifyNpm(selection) === 'verified', 'npm publication is pending');
    return {
      status: 'verified', version, source, upstream, catalogSHA, sha256: hash,
      skillFiles: manifest.skill, mirror,
      github: cliUrl + '/releases/tag/v' + version,
      skill: 'https://github.com/' + policy.skill + '/tree/' + catalogSHA + '/skills/walletauth',
      npm: 'https://www.npmjs.com/package/' + policy.package + '/v/' + version,
      tarball: cliUrl + '/releases/download/v' + version + '/' + tarball,
    };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(await resolveRelease(), null, 2));
}
