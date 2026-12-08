import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { inspectCandidate, sourceRepository, signerWorkflow, packageName } from '../downstream/release.mjs';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const sha256 = content => createHash('sha256').update(content).digest('hex');
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const pretty = value => JSON.stringify(value, null, 2) + '\n';
const shaPattern = /^[a-f0-9]{40}$/;
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const archiveName = version => 'walletauthdev-walletauth-' + version + '.tgz';

function requireSelection({ source, version, run }) {
  if (!shaPattern.test(source) || !stableVersion.test(version) || !/^[1-9]\d*$/.test(run)) {
    throw new Error('Supply the exact source SHA, stable package version and canonical workflow run ID.');
  }
}

function archiveJson(tarball, entry) {
  return JSON.parse(execFileSync('tar', ['-xOzf', tarball, 'package/' + entry], { encoding: 'utf8' }));
}

function inspectTarball(tarball, source, version) {
  const pkg = archiveJson(tarball, 'package.json');
  const bundle = archiveJson(tarball, 'bundle/manifest.json');
  const compatibility = archiveJson(tarball, 'compatibility.json');
  if (pkg.name !== packageName || pkg.version !== version || pkg.bin?.walletauth !== 'src/walletauth.mjs' ||
      Object.keys(pkg.bin).length !== 1 || pkg.private === true ||
      pkg.publishConfig?.registry !== 'https://registry.npmjs.org/' || pkg.publishConfig?.access !== 'public' ||
      pkg.repository?.url !== 'git+https://github.com/' + sourceRepository + '.git' ||
      ['scripts', 'dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies'].some(key => Object.hasOwn(pkg, key)) ||
      bundle.commit !== source || bundle.repository !== 'https://github.com/' + sourceRepository ||
      !shaPattern.test(bundle.sourceTree) || compatibility.cli !== version || compatibility.skill !== version) {
    throw new Error('Tarball package, source or CLI–Skill compatibility does not match the release selection.');
  }
  return { bundle, compatibility };
}

async function auditDependencies(dependencies) {
  const directory = await mkdtemp(join(tmpdir(), 'walletauth-cli-audit-'));
  try {
    const entries = {};
    for (const { name, version, resolved, integrity } of dependencies) {
      if (Object.hasOwn(entries, 'node_modules/' + name)) throw new Error('Multiple bundled versions of ' + name);
      entries['node_modules/' + name] = { version, resolved, integrity };
    }
    const root = {
      name: 'walletauth-cli-audit', version: '0.0.0',
      dependencies: Object.fromEntries(dependencies.map(({ name, version }) => [name, version])),
    };
    await Promise.all([
      writeFile(join(directory, 'package.json'), pretty(root)),
      writeFile(join(directory, 'package-lock.json'), pretty({
        ...root, lockfileVersion: 3, requires: true, packages: { '': root, ...entries },
      })),
    ]);
    const result = spawnSync('npm', ['audit', '--package-lock-only', '--ignore-scripts', '--audit-level=high',
      '--json', '--registry=https://registry.npmjs.org/'], { cwd: directory, encoding: 'utf8', timeout: 60000 });
    const report = JSON.parse(result.stdout || '{}');
    if (result.status !== 0 || report.metadata?.vulnerabilities?.high !== 0 ||
        report.metadata?.vulnerabilities?.critical !== 0) {
      throw new Error('Bundled dependency audit failed or reported a high or critical vulnerability.');
    }
    return report;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function sbom(bundle, version, digest) {
  const packages = bundle.dependencies.map(({ name, version: dependencyVersion, resolved, license }, index) => ({
    SPDXID: 'SPDXRef-Dependency-' + index,
    name, versionInfo: dependencyVersion, downloadLocation: resolved,
    licenseConcluded: license, licenseDeclared: license, filesAnalyzed: false, copyrightText: 'NOASSERTION',
    externalRefs: [{ referenceCategory: 'PACKAGE-MANAGER', referenceType: 'purl',
      referenceLocator: 'pkg:npm/' + name.replace('@', '%40') + '@' + dependencyVersion }],
  }));
  return {
    spdxVersion: 'SPDX-2.3', dataLicense: 'CC0-1.0', SPDXID: 'SPDXRef-DOCUMENT',
    name: 'WalletAuth CLI ' + version,
    documentNamespace: 'https://github.com/' + sourceRepository + '/sbom/sha256/' + digest,
    creationInfo: { created: new Date().toISOString(), creators: ['Tool: WalletAuth CLI candidate builder'] },
    documentDescribes: ['SPDXRef-WalletAuth'],
    packages: [{
      SPDXID: 'SPDXRef-WalletAuth', name: packageName, versionInfo: version, downloadLocation: 'NOASSERTION',
      licenseConcluded: 'MIT', licenseDeclared: 'MIT', filesAnalyzed: false, copyrightText: 'NOASSERTION',
      checksums: [{ algorithm: 'SHA256', checksumValue: digest }],
    }, ...packages],
    relationships: packages.map(({ SPDXID }) => ({
      spdxElementId: 'SPDXRef-WalletAuth', relatedSpdxElement: SPDXID, relationshipType: 'DEPENDS_ON',
    })),
  };
}

async function prepare(directory, selection) {
  requireSelection(selection);
  const { source, version, run } = selection;
  // Start with a new candidate directory so an earlier review cannot be overwritten.
  await mkdir(dirname(directory), { recursive: true });
  await mkdir(directory, { mode: 0o700 });
  try {
    const packed = JSON.parse(execFileSync(process.execPath, [join(packageRoot, 'scripts/pack.mjs'), directory],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
    if (packed.source !== source || basename(packed.tarball) !== archiveName(version)) {
      throw new Error('The checkout and packed version must match the selected release.');
    }
    const { bundle, compatibility } = inspectTarball(packed.tarball, source, version);
    const report = await auditDependencies(bundle.dependencies);
    const notice = execFileSync('tar', ['-xOzf', packed.tarball, 'package/LICENSE',
      'package/bundle/LICENSE', 'package/bundle/third-party.txt']);
    await Promise.all([
      writeFile(join(directory, 'sbom.spdx.json'), pretty(sbom(bundle, version, packed.sha256))),
      writeFile(join(directory, 'security.json'), pretty({ credentialScan: 'pass', audit: report })),
      writeFile(join(directory, 'license.txt'), notice),
    ]);
    const files = {};
    for (const name of [archiveName(version), 'license.txt', 'sbom.spdx.json', 'security.json']) {
      files[name] = sha256(await readFile(join(directory, name)));
    }
    await writeFile(join(directory, 'checksums.sha256'),
      Object.entries(files).map(([file, hash]) => hash + '  ' + file + '\n').join(''));
    files['checksums.sha256'] = sha256(await readFile(join(directory, 'checksums.sha256')));
    await writeFile(join(directory, 'release.json'), pretty({
      schema: 1, package: packageName, executable: 'walletauth', version, tag: 'v' + version,
      sourceRepository, source, sourceTree: bundle.sourceTree, workflow: signerWorkflow, run,
      toolchain: { node: process.versions.node, npm: execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim(),
        esbuild: bundle.esbuild },
      compatibility, files,
    }));
    await verifyCandidate(directory, selection, packed.sha256);
  } catch (error) {
    await rm(directory, { force: true, recursive: true });
    throw error;
  }
}

export async function verifyCandidate(directory, selection, digest) {
  const { source, version } = selection;
  const { tarball: asset } = await inspectCandidate(directory, { ...selection, hash: digest });
  const manifest = await json(join(directory, 'release.json'));
  const { bundle, compatibility } = inspectTarball(join(directory, asset), source, version);
  if (manifest.sourceTree !== bundle.sourceTree || JSON.stringify(manifest.compatibility) !== JSON.stringify(compatibility)) {
    throw new Error('Candidate source tree or compatibility metadata does not match the tarball.');
  }
  const inventory = await json(join(directory, 'sbom.spdx.json'));
  const expectedComponents = [packageName + '@' + version, ...bundle.dependencies.map(dep => dep.name + '@' + dep.version)];
  if (inventory.spdxVersion !== 'SPDX-2.3' ||
      JSON.stringify(inventory.packages?.map(pkg => pkg.name + '@' + pkg.versionInfo)) !== JSON.stringify(expectedComponents) ||
      inventory.packages[0].checksums?.[0]?.checksumValue !== digest) {
    throw new Error('Candidate SBOM does not match the bundled components and tarball digest.');
  }
  const security = await json(join(directory, 'security.json'));
  const risks = security.audit?.metadata?.vulnerabilities;
  if (security.credentialScan !== 'pass' || risks?.high !== 0 || risks?.critical !== 0) {
    throw new Error('Candidate security evidence is missing or failed.');
  }
  return manifest;
}

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    source: { type: 'string' }, version: { type: 'string' }, run: { type: 'string' }, digest: { type: 'string' },
  } });
  const [operation, directory] = positionals;
  if (positionals.length !== 2 || !['prepare', 'verify'].includes(operation)) {
    throw new Error('Use prepare|verify DIRECTORY with --source SHA --version VERSION --run ID and --digest SHA256 for verify.');
  }
  if (operation === 'prepare') await prepare(resolve(directory), values);
  else await verifyCandidate(resolve(directory), values, values.digest);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
