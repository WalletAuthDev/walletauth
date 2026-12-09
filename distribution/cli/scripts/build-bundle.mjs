import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, version as esbuildVersion } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
if (!process.argv[2]) throw new Error('Supply the bundle staging directory.');
const out = resolve(process.argv[2]);
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const inputs = ['cli', 'distribution/cli', 'skills/walletauth', 'docs/AGENT_CLI_LICENSE.md', 'package.json', 'package-lock.json'];
inputs.push('.walletauth-sync.json');
if (git('status', '--porcelain', '--untracked-files=all', '--', ...inputs)) {
  throw new Error('Commit the CLI build inputs before creating an artifact.');
}

const artifact = 'agent-cli.mjs';
const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: ['cli/agent-distribution.ts'],
  outfile: resolve(out, artifact),
  platform: 'node',
  target: 'node22.22',
  format: 'esm',
  bundle: true,
  metafile: true,
  legalComments: 'inline',
  write: true,
});

const lock = JSON.parse(await readFile(resolve(root, 'package-lock.json'), 'utf8'));
const standalone = lock.name === 'walletauth-cli';
const pkgNames = new Set();
const outputInputs = Object.values(metafile.outputs).flatMap(output => Object.entries(output.inputs));
for (const [input, { bytesInOutput }] of outputInputs) {
  if (!bytesInOutput) continue;
  if (input.startsWith('cli/')) continue;
  const packagePath = input.match(/^(.*?node_modules\/(?:@[^/]+\/)?[^/]+)(?=\/(?!.*node_modules\/))/)?.[1];
  if (!packagePath || !lock.packages[packagePath]?.integrity) {
    throw new Error('Unexpected source in the WalletAuth CLI bundle: ' + input);
  }
  pkgNames.add(packagePath);
}

const dependencies = [];
const identifiers = new Set();
const licenses = [];
for (const path of [...pkgNames].sort()) {
  const { version, resolved, integrity } = lock.packages[path];
  if (!integrity.startsWith('sha512-') || new URL(resolved).origin !== 'https://registry.npmjs.org') {
    throw new Error('Invalid locked metadata for bundled dependency: ' + path);
  }
  const name = path.split('node_modules/').at(-1);
  const directory = resolve(root, path);
  const { license } = JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8'));
  if (typeof license !== 'string') throw new Error('Missing third-party license metadata for ' + name);
  const identifier = name + '@' + version;
  if (identifiers.has(identifier)) continue;
  identifiers.add(identifier);
  const licenseNames = (await readdir(directory)).filter(name => /^(license|copying|notice)(\.|$)/i.test(name)).sort();
  if (!licenseNames.length) throw new Error('Missing third-party license for ' + name);
  dependencies.push({ name, version, license, integrity, resolved });
  for (const file of licenseNames) {
    licenses.push('# ' + name + '@' + version + ' / ' + file + '\n\n' +
      await readFile(resolve(directory, file), 'utf8'));
  }
}

await writeFile(resolve(out, 'third-party.txt'), licenses.join('\n\n'));
await cp(resolve(root, 'docs/AGENT_CLI_LICENSE.md'), resolve(out, 'LICENSE'));
const files = {};
for (const file of [artifact, 'third-party.txt', 'LICENSE']) {
  files[file] = createHash('sha256').update(await readFile(resolve(out, file))).digest('hex');
}
const manifest = {
  schema: 1,
  repository: standalone ? 'https://github.com/WalletAuthDev/cli' : 'https://github.com/WalletAuthDev/walletauth',
  commit: git('rev-parse', 'HEAD'),
  sourceTree: git('rev-parse', 'HEAD^{tree}'),
  esbuild: esbuildVersion,
  license: 'MIT',
  dependencies,
  files,
};
await writeFile(resolve(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Built WalletAuth CLI bundle for ' + manifest.commit);
