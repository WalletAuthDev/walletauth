import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';

const maxTarball = 8 * 1024 * 1024;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

export async function verifiedLocalTarball(path, digest) {
  if (!path || !isDigest(digest)) throw new Error('Supply --tarball and its reviewed --sha256 together.');
  const file = await stat(path);
  if (!file.isFile() || file.size > maxTarball) throw new Error('Supply a regular CLI tarball within the supported size.');
  const content = await readFile(path);
  if (content.length > maxTarball || sha256(content) !== digest) throw new Error('CLI tarball digest mismatch.');
  return content;
}
