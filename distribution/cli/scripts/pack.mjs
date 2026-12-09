import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const destination = resolve(process.argv[2] ?? join(repo, 'dist/walletauth-cli'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const credential = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\b(?:ghp_|github_pat_|npm_)[A-Za-z0-9_]{30,}\b|\b(?:sk-live-|sk-proj-)[A-Za-z0-9_-]{25,}\b|\b(?:secret|privateKey|access_token|client_secret)["']?\s*[:=]\s*["']0x[a-fA-F0-9]{64}["']/;

const stage = await mkdtemp(join(tmpdir(), 'walletauth-pack-'));
try {
  const bundle = join(stage, 'bundle');
  execFileSync(process.execPath, [join(packageRoot, 'scripts/build-bundle.mjs'), bundle], {
    stdio: ['ignore', 2, 'inherit'],
  });
  const packageJson = await json(join(packageRoot, 'package.json'));
  const project = await json(join(repo, 'package.json'));
  const lock = await json(join(packageRoot, 'package-lock.json'));
  const compatibility = await json(join(packageRoot, 'compatibility.json'));
  const skill = await readFile(join(repo, 'skills/walletauth/SKILL.md'), 'utf8');
  const manifestFile = await readFile(join(bundle, 'manifest.json'));
  const manifest = JSON.parse(manifestFile);
  if (packageJson.private === true || packageJson.name !== '@walletauthdev/walletauth' ||
      packageJson.publishConfig?.registry !== 'https://registry.npmjs.org/' ||
      packageJson.publishConfig?.access !== 'public' ||
      packageJson.homepage !== 'https://github.com/WalletAuthDev/cli' ||
      Object.keys(lock.packages).length !== 1 || !Object.hasOwn(lock.packages, '') ||
      lock.name !== packageJson.name || lock.version !== packageJson.version ||
      compatibility.cli !== packageJson.version || compatibility.skill !== packageJson.version ||
      !/^---\nname: walletauth\ndescription: [^\n]{1,1024}\nlicense: MIT\nmetadata:\n  version: "[^\n]+"\n---\n/.test(skill) ||
      !skill.includes(`version: "${packageJson.version}"`) ||
      !skill.includes(`walletauth doctor --skill-version ${packageJson.version}`)) {
    throw new Error('WalletAuth package, lockfile and canonical skill metadata do not agree.');
  }
  compatibility.manifestSha256 = digest(manifestFile);
  const { scripts, ...installedPackage } = packageJson;
  if (project.private === true && project.name === 'walletauth-cli') {
    installedPackage.name = 'walletauth-cli';
    installedPackage.repository = { type: 'git', url: 'git+https://github.com/WalletAuthDev/cli.git' };
  }
  await writeFile(join(stage, 'package.json'), JSON.stringify(installedPackage, null, 2) + '\n');
  await writeFile(join(stage, 'compatibility.json'), JSON.stringify(compatibility, null, 2) + '\n');
  await cp(join(packageRoot, 'LICENSE'), join(stage, 'LICENSE'));
  await cp(join(packageRoot, 'src'), join(stage, 'src'), { recursive: true });
  await mkdir(join(stage, 'skills'));
  await cp(join(repo, 'skills/walletauth'), join(stage, 'skills/walletauth'), { recursive: true });
  for (const file of ['package.json', 'LICENSE', ...packageJson.files]) {
    if (credential.test(await readFile(join(stage, file), 'utf8'))) {
      throw new Error('Possible credential material in packaged file ' + file);
    }
  }

  const packed = JSON.parse(execFileSync('npm', ['pack', '--offline', '--ignore-scripts', '--json'], {
    cwd: stage, encoding: 'utf8',
  }));
  const [{ filename, files }] = packed;
  const actual = files.map(file => file.path).sort();
  const expected = ['LICENSE', 'package.json', ...packageJson.files].sort();
  if (actual.join('\n') !== expected.join('\n')) throw new Error('Unexpected npm package inventory.');
  const tarball = join(destination, filename);
  await mkdir(destination, { recursive: true });
  await cp(join(stage, filename), tarball);
  console.log(JSON.stringify({
    tarball, sha256: digest(await readFile(tarball)), source: manifest.commit, tree: manifest.sourceTree,
    dependencies: manifest.dependencies.map(dep => `${dep.name}@${dep.version}`), files: actual,
  }));
} finally {
  await rm(stage, { recursive: true, force: true });
}
