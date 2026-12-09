import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { auditDependencies, sbom } from './release-audit.mjs';

const packageName = 'walletauth-cli';
const sourceRepository = 'WalletAuthDev/cli';
const signerWorkflow = sourceRepository + '/.github/workflows/publish-coordinated.yml';
const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const skillPaths = ['LICENSE', 'SKILL.md', 'references/workflow.md'];
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const sha = /^[a-f0-9]{40}$/;
const hash = /^[a-f0-9]{64}$/;
const digest = data => createHash('sha256').update(data).digest('hex');
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const pretty = value => JSON.stringify(value, null, 2) + '\n';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const tarballName = version => packageName + '-' + version + '.tgz';
const assets = version => [tarballName(version), 'checksums.sha256', 'sbom.spdx.json', 'security.json'];
const inspect = (tarball, path) => execFileSync('tar', ['-xOzf', tarball, 'package/' + path], { maxBuffer: 8 * 1024 * 1024 });

export function versionBump(previous, next) {
  if (!stable.test(previous) || !stable.test(next)) throw new Error('A coordinated version must use stable SemVer.');
  const oldParts = previous.split('.').map(BigInt);
  const newParts = next.split('.').map(BigInt);
  const changed = newParts.findIndex((value, index) => value !== oldParts[index]);
  if (changed < 0) return false;
  if (newParts[changed] < oldParts[changed]) throw new Error('A coordinated release cannot downgrade the version.');
  return true;
}

function selectionIsValid({ source, version, run }) {
  return sha.test(source) && stable.test(version) && /^[1-9]\d*$/.test(run);
}

function packageEvidence(tarball, selection) {
  const pkg = JSON.parse(inspect(tarball, 'package.json'));
  const bundle = JSON.parse(inspect(tarball, 'bundle/manifest.json'));
  const compatibility = JSON.parse(inspect(tarball, 'compatibility.json'));
  if (pkg.name !== packageName || pkg.version !== selection.version || pkg.bin?.walletauth !== 'src/walletauth.mjs' ||
      Object.keys(pkg.bin).length !== 1 || pkg.private === true ||
      pkg.repository?.url !== 'git+https://github.com/' + sourceRepository + '.git' ||
      pkg.publishConfig?.registry !== 'https://registry.npmjs.org/' || pkg.publishConfig?.access !== 'public' ||
      ['scripts', 'dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies'].some(key => Object.hasOwn(pkg, key)) ||
      bundle.commit !== selection.source || bundle.repository !== 'https://github.com/' + sourceRepository ||
      !sha.test(bundle.sourceTree) || compatibility.cli !== selection.version || compatibility.skill !== selection.version ||
      compatibility.manifestSha256 !== digest(inspect(tarball, 'bundle/manifest.json'))) {
    throw new Error('The CLI artifact differs from the selected downstream candidate.');
  }
  for (const [path, expected] of Object.entries(bundle.files)) {
    if (!['agent-cli.mjs', 'third-party.txt', 'LICENSE'].includes(path) ||
        digest(inspect(tarball, 'bundle/' + path)) !== expected) throw new Error('Invalid bundle checksum.');
  }
  const skill = Object.fromEntries(skillPaths.map(path => [path, digest(inspect(tarball, 'skills/walletauth/' + path))]));
  return { bundle, skill, skillSha256: digest(pretty(skill)) };
}

export async function verifyStandaloneCandidate(directory, selection) {
  if (!selectionIsValid(selection) || !hash.test(selection.hash)) throw new Error('Invalid reviewed candidate selection.');
  const expected = [...assets(selection.version), 'candidate.json'].sort();
  if (JSON.stringify((await readdir(directory)).sort()) !== JSON.stringify(expected)) {
    throw new Error('Candidate inventory differs from the allowed files.');
  }
  for (const path of expected) {
    if (!(await lstat(join(directory, path))).isFile()) throw new Error('Candidate assets must be regular files.');
  }

  const manifest = await json(join(directory, 'candidate.json'));
  const tarball = tarballName(selection.version);
  if (manifest.schema !== 1 || manifest.package !== packageName || manifest.version !== selection.version ||
      manifest.repository !== sourceRepository || manifest.workflow !== signerWorkflow ||
      manifest.source !== selection.source || manifest.run !== selection.run ||
      manifest.files?.[tarball] !== selection.hash ||
      JSON.stringify(Object.keys(manifest.files).sort()) !== JSON.stringify(assets(selection.version).sort()) ||
      (manifest.mode === 'synchronized' ? !sha.test(manifest.upstream) : manifest.mode !== 'independent' || manifest.upstream !== null)) {
    throw new Error('Candidate manifest differs from the reviewed selection.');
  }
  for (const [file, expected] of Object.entries(manifest.files)) {
    if (digest(await readFile(join(directory, file))) !== expected) throw new Error('Candidate checksum mismatch: ' + file);
  }
  const { bundle, skill, skillSha256 } = packageEvidence(join(directory, tarball), selection);
  const inventory = await json(join(directory, 'sbom.spdx.json'));
  const components = [packageName + '@' + selection.version, ...bundle.dependencies.map(dep => dep.name + '@' + dep.version)];
  const security = await json(join(directory, 'security.json'));
  if (manifest.tree !== bundle.sourceTree || manifest.skillSha256 !== skillSha256 || pretty(manifest.skill) !== pretty(skill) ||
      inventory.spdxVersion !== 'SPDX-2.3' || pretty(inventory.packages.map(pkg => pkg.name + '@' + pkg.versionInfo)) !== pretty(components) ||
      inventory.packages[0].checksums?.[0]?.checksumValue !== selection.hash ||
      security.credentialScan !== 'pass' || security.audit?.metadata?.vulnerabilities?.high !== 0 ||
      security.audit?.metadata?.vulnerabilities?.critical !== 0) {
    throw new Error('Candidate provenance, Skill snapshot, SBOM or security evidence differs.');
  }
  return manifest;
}

async function prepare(directory, selection) {
  if (!selectionIsValid(selection) || git('rev-parse', 'HEAD') !== selection.source) {
    throw new Error('Prepare from the selected downstream commit only.');
  }
  const state = await json(join(root, '.walletauth-sync.json')).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (state && (state.repository !== sourceRepository || !sha.test(state.upstream))) {
    throw new Error('Invalid upstream synchronization record.');
  }

  await mkdir(directory, { mode: 0o700 });
  try {
    const packed = JSON.parse(execFileSync(process.execPath, [join(packageRoot, 'scripts/pack.mjs'), directory],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
    const name = tarballName(selection.version);
    if (basename(packed.tarball) !== name || packed.source !== selection.source) {
      throw new Error('Packager returned a different artifact or source.');
    }
    const { bundle, skill, skillSha256 } = packageEvidence(packed.tarball, selection);
    const audit = await auditDependencies(bundle.dependencies);
    await Promise.all([
      writeFile(join(directory, 'sbom.spdx.json'), pretty(sbom(bundle, selection.version, packed.sha256, { sourceRepository, packageName }))),
      writeFile(join(directory, 'security.json'), pretty({ credentialScan: 'pass', audit })),
    ]);
    const files = {};
    for (const file of [name, 'sbom.spdx.json', 'security.json']) files[file] = digest(await readFile(join(directory, file)));
    await writeFile(join(directory, 'checksums.sha256'), Object.entries(files).map(([file, hash]) => hash + '  ' + file).join('\n') + '\n');
    files['checksums.sha256'] = digest(await readFile(join(directory, 'checksums.sha256')));
    await writeFile(join(directory, 'candidate.json'), pretty({
      schema: 1, package: packageName, repository: sourceRepository, workflow: signerWorkflow,
      version: selection.version, source: selection.source, run: selection.run, tree: bundle.sourceTree,
      mode: state ? 'synchronized' : 'independent', upstream: state?.upstream ?? null,
      skill, skillSha256, files,
    }));
    return await verifyStandaloneCandidate(directory, { ...selection, hash: packed.sha256 });
  } catch (error) {
    await rm(directory, { force: true, recursive: true });
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    source: { type: 'string' }, version: { type: 'string' }, run: { type: 'string' }, hash: { type: 'string' },
  } });
  const [command, directory] = positionals;
  if (command === 'version-bump' && positionals.length === 3) {
    console.log(versionBump(directory, positionals[2]));
  } else if (positionals.length === 2 && ['prepare', 'verify'].includes(command)) {
    const candidate = await (command === 'prepare' ? prepare(resolve(directory), values) : verifyStandaloneCandidate(resolve(directory), values));
    console.log(JSON.stringify(candidate));
  } else {
    throw new Error('Use version-bump OLD NEW or prepare|verify DIRECTORY --source SHA --version VERSION --run RUN [--hash SHA256].');
  }
}
