import { readFileSync } from 'node:fs';
import { encode } from 'gpt-tokenizer/encoding/cl100k_base';

const count = encode(readFileSync(process.argv[2], 'utf8')).length;
if (count > Number(process.argv[3])) throw new Error(`llms.txt exceeds its token budget (${count})`);
console.log(`llms.txt uses ${count} cl100k_base tokens`);
