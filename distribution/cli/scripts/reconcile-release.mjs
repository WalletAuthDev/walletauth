import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { lstat, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { verifyStandaloneCandidate } from './standalone-candidate.mjs';

const repository = 'WalletAuthDev/cli';
const repositoryUrl = 'https://github.com/' + repository;
const packageName = 'walletauth-cli';
const registry = 'https://registry.npmjs.org';
const branch = 'refs/heads/main';
const workflow = '.github/workflows/publish-coordinated.yml';
const provenance = 'https://slsa.dev/provenance/v1';
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const stageId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const maxResponse = 8 * 1024 * 1024;
const digest = (algorithm, value) => createHash(algorithm).update(value).digest('hex');
const archive = version => packageName + '-' + version + '.tgz';
const expectedUrl = version => registry + '/' + packageName + '/-/' + archive(version);
const gh = args => execFileSync('gh', args, { encoding: 'utf8', timeout: 60_000, maxBuffer: maxResponse });

export function verifyNpmStatement(statement, identity, selection, sha512) {
  const definition = statement.predicate?.buildDefinition;
  const origin = definition?.externalParameters?.workflow;
  const source = definition?.resolvedDependencies;
  const run = statement.predicate?.runDetails;
  const subject = statement.subject?.[0];
  if (identity !== 'URI:' + repositoryUrl + '/' + workflow + '@' + branch ||
      statement._type !== 'https://in-toto.io/Statement/v1' || statement.predicateType !== provenance ||
      statement.subject?.length !== 1 || subject?.name !== 'pkg:npm/' + packageName + '@' + selection.version ||
      subject?.digest?.sha512 !== sha512 ||
      definition?.buildType !== 'https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1' ||
      origin?.repository !== repositoryUrl || origin?.path !== workflow || origin?.ref !== branch ||
      definition.internalParameters?.github?.event_name !== 'push' ||
      source?.length !== 1 || source[0].uri !== 'git+' + repositoryUrl + '@' + branch ||
      source[0].digest?.gitCommit !== selection.source ||
      run?.builder?.id !== 'https://github.com/actions/runner/github-hosted' ||
      run?.metadata?.invocationId !== repositoryUrl + '/actions/runs/' + selection.run + '/attempts/1') {
    throw new Error('npm provenance does not identify the reviewed package, workflow, source and staging run.');
  }
}

async function response(url, fetcher) {
  for (let attempt = 0; attempt < 3; ++attempt) {
    try {
      const result = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
      if (!([429, 502, 503, 504].includes(result.status) && attempt < 2)) return result;
      await result.body?.cancel();
    } catch (error) {
      if (attempt === 2) throw error;
    }
    await delay(200 * 2 ** attempt);
  }
}

async function bytes(message) {
  if (!message.ok || !message.body) throw new Error('Registry request failed with HTTP ' + message.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of message.body) {
    size += chunk.length;
    if (size > maxResponse) throw new Error('Registry response exceeds the release verification limit.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function npmClient(directory) {
  const env = {
    PATH: process.env.PATH, XDG_STATE_HOME: join(directory, 'wallet-state'),
    npm_config_cache: join(directory, 'npm-cache'), npm_config_userconfig: join(directory, 'npmrc'),
    npm_config_globalconfig: join(directory, 'global-npmrc'), npm_config_registry: registry + '/',
    npm_config_ignore_scripts: 'true',
  };
  return {
    env,
    run: args => execFileSync('npm', args, { cwd: directory, env, encoding: 'utf8', timeout: 120_000, maxBuffer: maxResponse }),
  };
}

async function auditNpm(selection) {
  const directory = await mkdtemp(join(tmpdir(), 'walletauth-provenance-'));
  try {
    await writeFile(join(directory, 'package.json'), JSON.stringify({ name: 'verify-walletauth-provenance', private: true }));
    const { run: npm } = npmClient(directory);
    npm(['install', '--save-exact', '--ignore-scripts', '--no-audit', '--no-fund', packageName + '@' + selection.version]);
    const result = JSON.parse(npm(['audit', 'signatures', '--include-attestations', '--json']));
    if (result.invalid?.length || result.missing?.length) throw new Error('npm signature or attestation verification failed.');
    const published = result.verified?.filter(entry => entry.name === packageName && entry.version === selection.version);
    const bundles = published?.[0]?.attestationBundles?.filter(entry => entry.predicateType === provenance);
    if (published?.length !== 1 || bundles?.length !== 1) throw new Error('No verified npm build provenance found.');
    const bundle = bundles[0].bundle;
    const material = bundle.verificationMaterial;
    const certificate = material.certificate?.rawBytes ?? material.x509CertificateChain?.certificates?.[0]?.rawBytes;
    const identity = new X509Certificate(Buffer.from(certificate, 'base64')).subjectAltName;
    const statement = JSON.parse(Buffer.from(bundle.dsseEnvelope.payload, 'base64'));
    return { statement, identity };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function verifyPublishedNpm(selection, { fetcher = fetch, audit = auditNpm } = {}) {
  if (!stable.test(selection.version) || !/^[a-f0-9]{64}$/.test(selection.hash)) throw new Error('Invalid npm candidate selection.');
  const result = await response(registry + '/' + packageName + '/' + selection.version, fetcher);
  if (result.status === 404) return 'pending';
  const metadata = JSON.parse(await bytes(result));
  if (metadata.name !== packageName || metadata.version !== selection.version || metadata.dist?.tarball !== expectedUrl(selection.version)) {
    throw new Error('Registry metadata does not identify the selected tarball.');
  }
  if (!metadata.dist.attestations?.url?.startsWith(registry + '/-/npm/v1/attestations/')) {
    throw new Error('The published npm version lacks registry provenance.');
  }
  const tarball = await bytes(await response(expectedUrl(selection.version), fetcher));
  const sha512 = digest('sha512', tarball);
  if (selection.hash !== digest('sha256', tarball) ||
      metadata.dist.integrity !== 'sha512-' + Buffer.from(sha512, 'hex').toString('base64')) {
    throw new Error('Published npm tarball differs from the reviewed candidate.');
  }
  const { statement, identity } = await audit(selection);
  verifyNpmStatement(statement, identity, selection, sha512);
  const packageInfo = JSON.parse(await bytes(await response(registry + '/' + packageName, fetcher)));
  if (packageInfo['dist-tags']?.latest !== selection.version) {
    throw new Error('The public latest tag differs from the selected version. Supersession requires maintainer review.');
  }
  return 'verified';
}

export function releaseState(release, manifest, manifestHash) {
  const files = { ...manifest.files, 'candidate.json': manifestHash };
  const missing = new Set(Object.keys(files));
  if (!release) return { status: 'absent', missing: [...missing] };
  if (release.tag_name !== 'v' + manifest.version || release.target_commitish !== manifest.source ||
      release.prerelease !== false || (!release.draft && !release.published_at)) {
    throw new Error('Existing GitHub release is bound to a different or ambiguous candidate.');
  }
  for (const asset of release.assets) {
    if (!missing.delete(asset.name) || asset.state !== 'uploaded' || asset.digest !== 'sha256:' + files[asset.name]) {
      throw new Error('Existing GitHub release contains an unexpected or substituted asset: ' + asset.name);
    }
  }
  if (!release.draft && missing.size) throw new Error('Public GitHub release is incomplete.');
  return { status: release.draft ? 'draft' : 'public', missing: [...missing] };
}

export function stageState(receipt, manifest) {
  if (!receipt || !['staged', 'staging-attempted'].includes(receipt.status) ||
      receipt.package !== packageName || receipt.version !== manifest.version || receipt.run !== manifest.run ||
      receipt.sha256 !== manifest.files[archive(manifest.version)] ||
      (receipt.status === 'staged' && !stageId.test(receipt.stageId))) {
    throw new Error('Staging evidence is absent or not bound to the selected candidate.');
  }
  return receipt.status;
}

export async function verifyHostedCandidate(directory, selection) {
  const manifest = await verifyStandaloneCandidate(directory, selection);
  for (const path of [archive(selection.version), 'candidate.json']) {
    gh(['attestation', 'verify', join(directory, path), '--repo', repository,
      '--signer-workflow', repository + '/' + workflow, '--source-ref', branch,
      '--source-digest', selection.source, '--deny-self-hosted-runners']);
  }
  return manifest;
}

async function verifyCurrentVersion(selection) {
  const file = JSON.parse(gh(['api', 'repos/' + repository + '/contents/distribution/cli/package.json?ref=main']));
  const packageJson = JSON.parse(Buffer.from(file.content, 'base64'));
  if (packageJson.version !== selection.version) throw new Error('Protected main now selects a different CLI version.');
}

function findRelease(tag) {
  const matches = JSON.parse(gh(['api', '--paginate', '--slurp', 'repos/' + repository + '/releases?per_page=100']))
    .flat().filter(release => release.tag_name === tag);
  if (matches.length > 1) throw new Error('Multiple GitHub releases use the selected tag.');
  return matches[0];
}

export function prepareGithubDraft(directory, manifest, manifestHash, release, runGh = gh) {
  const tag = 'v' + manifest.version;
  let state = releaseState(release, manifest, manifestHash);
  if (state.status === 'absent') {
    const refs = JSON.parse(runGh(['api', 'repos/' + repository + '/git/matching-refs/tags/' + tag]));
    if (refs.some(ref => ref.ref === 'refs/tags/' + tag)) throw new Error('A Git tag already uses the release version.');
    release = JSON.parse(runGh(['api', '--method', 'POST', 'repos/' + repository + '/releases',
      '-f', 'tag_name=' + tag, '-f', 'target_commitish=' + manifest.source, '-F', 'draft=true',
      '-f', 'name=WalletAuth CLI ' + manifest.version,
      '-f', 'body=Coordinated CLI and Skill version ' + manifest.version + '\nCandidate SHA-256: ' + manifest.files[archive(manifest.version)]]));
    state = releaseState(release, manifest, manifestHash);
  }
  if (state.status !== 'draft' || !Number.isSafeInteger(release.id) || release.id < 1) {
    throw new Error('Expected a GitHub draft with a valid release ID.');
  }

  // A new draft may take time to appear in tag lookups or the release list.
  const upload = 'https://uploads.github.com/repos/' + repository + '/releases/' + release.id + '/assets';
  for (const file of state.missing) {
    const asset = JSON.parse(runGh(['api', '--method', 'POST', upload + '?name=' + encodeURIComponent(file),
      '--header', 'Content-Type: application/octet-stream', '--input', join(directory, file)]));
    if (asset.name !== file) throw new Error('GitHub returned a different asset name: ' + asset.name);
    release.assets.push(asset);
    releaseState(release, manifest, manifestHash);
  }
  return { github: 'draft', tag };
}

async function verifyPublicGithub(tag, manifest, directory, selection) {
  const downloaded = await mkdtemp(join(tmpdir(), 'walletauth-github-release-'));
  try {
    const ref = JSON.parse(gh(['api', 'repos/' + repository + '/git/ref/tags/' + tag]));
    if (ref.object?.type !== 'commit' || ref.object.sha !== selection.source) {
      throw new Error('The public GitHub tag does not point to the reviewed commit.');
    }
    gh(['release', 'download', tag, '--repo', repository, '--dir', downloaded, '--pattern', '*']);
    await verifyStandaloneCandidate(downloaded, selection);
    const expected = await readFile(join(directory, 'candidate.json'));
    if (!(await readFile(join(downloaded, 'candidate.json'))).equals(expected) || manifest.source !== selection.source) {
      throw new Error('GitHub served a different candidate manifest.');
    }
  } finally {
    await rm(downloaded, { recursive: true, force: true });
  }
}

async function verifyInstallations(directory, selection) {
  const tarball = join(directory, archive(selection.version));
  const name = packageName + '@' + selection.version;
  const tag = 'v' + selection.version;
  const githubAsset = repositoryUrl + '/releases/download/' + tag + '/' + archive(selection.version);
  const methods = [
    ['registry', name, []], ['github-asset', githubAsset, ['--allow-remote=root', '--allow-git=none']],
    ['local-tarball', tarball, ['--offline']], ['npm-exec', name, []],
  ];
  const results = {};
  for (const [method, input, options] of methods) {
    const client = await mkdtemp(join(tmpdir(), 'walletauth-consumer-'));
    try {
      const { run: npm, env } = npmClient(client);
      let version;
      if (method === 'npm-exec') {
        version = npm(['exec', '--yes', '--ignore-scripts', '--package=' + input, '--', 'walletauth', '--version']);
      } else {
        const prefix = join(client, 'installed');
        npm(['install', '--global', '--prefix', prefix, '--ignore-scripts', '--no-audit', '--no-fund', ...options, input]);
        const bundle = await readFile(join(prefix, 'lib/node_modules', packageName, 'bundle/agent-cli.mjs'));
        const executable = await readFile(join(prefix, 'lib/node_modules', packageName, 'src/walletauth.mjs'));
        if (!bundle.equals(execFileSync('tar', ['-xOzf', tarball, 'package/bundle/agent-cli.mjs'])) ||
            !executable.equals(execFileSync('tar', ['-xOzf', tarball, 'package/src/walletauth.mjs']))) {
          throw new Error('Installed CLI bytes differ from the attested candidate: ' + method);
        }
        version = execFileSync(join(prefix, 'bin/walletauth'), ['--version'], { cwd: client, env, encoding: 'utf8' });
      }
      if (version.trim() !== selection.version || await lstat(env.XDG_STATE_HOME).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      })) throw new Error('Public installation failed version or protected-state checks: ' + method);
      results[method] = 'verified';
    } finally {
      await rm(client, { recursive: true, force: true });
    }
  }
  return results;
}

export async function reconcile(mode, directory, selection, receiptPath) {
  const manifest = await verifyHostedCandidate(directory, selection);
  const manifestHash = digest('sha256', await readFile(join(directory, 'candidate.json')));
  const tag = 'v' + manifest.version;
  await verifyCurrentVersion(selection);
  const release = findRelease(tag);
  if (mode === 'draft') {
    return prepareGithubDraft(directory, manifest, manifestHash, release);
  }

  let github = releaseState(release, manifest, manifestHash);
  const staged = stageState(JSON.parse(await readFile(receiptPath)), manifest);
  const npm = await verifyPublishedNpm(selection);
  if (mode === 'publish') {
    if (npm !== 'verified' || github.status === 'absent' || github.missing.length) throw new Error('Publication needs verified npm bytes and a complete GitHub draft.');
    if (github.status === 'draft') {
      await verifyCurrentVersion(selection);
      gh(['release', 'edit', tag, '--repo', repository, '--draft=false', '--latest']);
    }
    github = releaseState(findRelease(tag), manifest, manifestHash);
    if (github.status !== 'public') throw new Error('GitHub publication is unconfirmed.');
  }
  if (github.status === 'public') {
    if (npm !== 'verified') throw new Error('GitHub is public before npm verification completed.');
    await verifyPublicGithub(tag, manifest, directory, selection);
  }
  if (mode === 'public' && (npm !== 'verified' || github.status !== 'public')) {
    throw new Error('Both npm and GitHub must be publicly verified before Skill promotion.');
  }
  const installations = mode === 'public' ? await verifyInstallations(directory, selection) : undefined;
  return { staged, npm, github: github.status, pendingAssets: github.missing, tag, digest: selection.hash, installations };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    source: { type: 'string' }, version: { type: 'string' }, run: { type: 'string' },
    hash: { type: 'string' }, receipt: { type: 'string' },
  } });
  const [mode, directory] = positionals;
  if (positionals.length !== 2 || !['draft', 'status', 'publish', 'public'].includes(mode) || (mode !== 'draft' && !values.receipt)) {
    throw new Error('Use draft|status|publish|public DIRECTORY with the source, version, run, hash and stage receipt.');
  }
  console.log(JSON.stringify(await reconcile(mode, resolve(directory), values, values.receipt)));
}
