import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { encode } from 'gpt-tokenizer/encoding/cl100k_base';

const [path, target] = process.argv.slice(2);
const count = encode(readFileSync(path, 'utf8')).length;
console.log(`${basename(path)} uses ${count} cl100k_base tokens (target ${target})`);
if (count > Number(target)) console.warn(`Review ${basename(path)} against its advisory token target.`);
