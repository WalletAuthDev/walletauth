import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pretty = value => JSON.stringify(value, null, 2) + '\n';

export async function auditDependencies(dependencies) {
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

export function sbom(bundle, version, digest, { sourceRepository, packageName }) {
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
