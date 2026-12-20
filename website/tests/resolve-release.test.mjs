import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { resolveRelease } from '../scripts/resolve-release.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const version = '0.1.4';
const source = '1'.repeat(40);
const upstream = '2'.repeat(40);
const catalogSHA = '3'.repeat(40);
const assets = {
  'candidate.json': JSON.stringify({ run: '123' }),
  'walletauth-cli-0.1.4.tgz': 'fixture tarball',
  'checksums.sha256': 'fixture checksums',
  'sbom.spdx.json': '{}',
  'security.json': '{}',
};
const files = Object.fromEntries(['LICENSE', 'SKILL.md', 'references/workflow.md'].map(name => [name, hash(name)]));
const record = { schema: 1, repository: 'WalletAuthDev/cli', version, source, upstream,
  release: 'v' + version, tarballSha256: hash(assets['walletauth-cli-0.1.4.tgz']), files };
const run = { head_branch: 'main', path: '.github/workflows/publish-coordinated.yml', status: 'completed',
  run_attempt: 1, event: 'push', head_sha: source };
const payload = { predicate: { runDetails: { metadata: {
  invocationId: 'https://github.com/WalletAuthDev/cli/actions/runs/123/attempts/1',
} } } };

function fixture({ draft = false, corrupted = false, changedSkill = false, check = 'success',
  npmState = 'verified', approval = record, withdrawn = [] } = {}) {
  return {
    withdrawn,
    readApi(path) {
      if (path.endsWith('/branches/main')) return { commit: { sha: catalogSHA } };
      if (path.endsWith('?recursive=1')) return { truncated: false, tree: Object.keys(files).map(name => ({
        path: 'skills/walletauth/' + name, type: 'blob', mode: '100644',
      })) };
      if (path.endsWith('/check-runs')) return { check_runs: [
        { name: 'WalletAuth Skill verification', app: { slug: 'github-actions' }, conclusion: check },
      ] };
      if (path.endsWith('/releases/tags/v' + version)) return {
        draft, prerelease: false, published_at: 'fixture', target_commitish: source,
        assets: Object.entries(assets).map(([name, bytes]) => ({ name, state: 'uploaded', digest: 'sha256:' + hash(bytes) })),
      };
      if (path.endsWith('/actions/runs/123')) return run;
      throw new Error('Unexpected fixture API ' + path);
    },
    readContents(repo, path, ref) {
      assert.equal(repo, 'WalletAuthDev/skills');
      assert.equal(ref, catalogSHA);
      if (path.endsWith('walletauth-release.json')) return JSON.stringify(approval);
      return changedSkill ? 'unexpected' : path.split('skills/walletauth/')[1];
    },
    async download(tag, directory) {
      assert.equal(tag, 'v' + version);
      for (const [name, bytes] of Object.entries(assets)) {
        await writeFile(join(directory, name), corrupted && name === 'candidate.json' ? 'corrupted' : bytes);
      }
    },
    async verifyHosted(directory, selection) {
      assert.deepEqual(selection, { version, source, hash: record.tarballSha256, run: '123' });
      return { upstream, skill: files };
    },
    async readRegistry(path) {
      if (path === '/walletauth-cli/' + version) {
        if (npmState === 'unavailable') throw new Error('npm metadata is unavailable');
        return { dist: { attestations: { url: 'https://registry.npmjs.org/-/npm/v1/attestations/fixture' } } };
      }
      assert.equal(path, '/-/npm/v1/attestations/fixture');
      return { attestations: [{ predicateType: 'https://slsa.dev/provenance/v1', bundle: {
        dsseEnvelope: { payload: Buffer.from(JSON.stringify(payload)).toString('base64') },
      } }] };
    },
    async verifyNpm(selection) {
      assert.equal(selection.hash, record.tarballSha256);
      return npmState;
    },
  };
}

test('resolves only the exact independently verified coordinated release', async () => {
  const result = await resolveRelease(fixture());
  assert.equal(result.status, 'verified');
  assert.equal(result.catalogSHA, catalogSHA);
  assert.equal(result.sha256, record.tarballSha256);
  assert.deepEqual(result.skillFiles, files);
  assert.deepEqual(Object.entries(result.mirror).map(([name, value]) => Buffer.from(value, 'base64').toString()),
    Object.keys(files));
  assert.equal(result.tarball, 'https://github.com/WalletAuthDev/cli/releases/download/v0.1.4/walletauth-cli-0.1.4.tgz');
});

test('draft, unverified catalog, mismatched bytes and pending npm fail closed', async () => {
  await assert.rejects(resolveRelease(fixture({ draft: true })), /incomplete/);
  await assert.rejects(resolveRelease(fixture({ check: 'queued' })), /verification is incomplete/);
  await assert.rejects(resolveRelease(fixture({ corrupted: true })), /asset digest differs/);
  await assert.rejects(resolveRelease(fixture({ changedSkill: true })), /Skill bytes differ/);
  await assert.rejects(resolveRelease(fixture({ npmState: 'pending' })), /publication is pending/);
  await assert.rejects(resolveRelease(fixture({ npmState: 'unavailable' })), /metadata is unavailable/);
});

test('explicit withdrawal removes the recommendation independently of remote artifacts', async () => {
  const result = await resolveRelease(fixture({ draft: true, withdrawn: [version] }));
  assert.equal(result.status, 'withdrawn');
  assert.equal(result.tarball, undefined);
});
