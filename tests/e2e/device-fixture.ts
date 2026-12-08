import { spawn } from 'node:child_process';
import jsQR from 'jsqr';
export function launchDevice(args:string[]){
 const child=spawn(process.execPath,['--import','tsx','cli/index.ts',...args],{env:process.env});let stdout='',stderr='',buffer='';const lines:string[]=[],waiters:((s:string)=>void)[]=[];
 child.stdout.on('data',chunk=>{const text=String(chunk);stdout+=text;buffer+=text;let end:number;while((end=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(waiters.length)waiters.shift()!(line);else lines.push(line);}});
 child.stderr.setEncoding('utf8');
 child.stderr.on('data',chunk=>stderr+=chunk);
 return {child,line:()=>lines.length?Promise.resolve(lines.shift()!):new Promise<string>(r=>waiters.push(r)),done:new Promise<{status:number|null;stdout:string;stderr:string}>(r=>child.once('close',status=>r({status,stdout,stderr})))};
}
// Decode the actual emitted half-block terminal QR, excluding stderr diagnostics.
export function decodeTerminal(text: string) {
 const lines = text.split('Open the verification URL')[0]
  .replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter(line => /^[ █▀▄]+$/.test(line));
 if (lines.length === 0) return undefined;
 // Rasterization changes the decoder's finder heuristics for dense QR patterns.
 for (const scale of [3, 2, 8]) {
  const decoded = decodeAtScale(lines, scale);
  if (decoded !== undefined) return decoded;
 }
 return undefined;
}

function decodeAtScale(lines: string[], scale: number) {
 const margin = 4;
 const width = (Math.max(...lines.map(line => line.length)) + margin * 2) * scale;
 const height = (lines.length * 2 + margin * 2) * scale;
 const data = new Uint8ClampedArray(width * height * 4).fill(255);
 lines.forEach((line, y) => Array.from(line).forEach((char, x) => {
  for (let half = 0; half < 2; half++) {
   if (!(char === '█' || (char === '▀' && half === 0) || (char === '▄' && half === 1))) continue;
   for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
    const pixel = (((y * 2 + half + margin) * scale + dy) * width + (x + margin) * scale + dx) * 4;
    data[pixel] = data[pixel + 1] = data[pixel + 2] = 0;
   }
  }
 }));

 // The decoder's finder can miss a valid matrix in one orientation.
 let pixels = data;
 let w = width, h = height;
 for (let turn = 0; turn < 4; turn++) {
  const decoded = jsQR(pixels, w, h);
  if (decoded) return decoded.data;
  if (turn === 3) break;

  const rotated = new Uint8ClampedArray(pixels.length).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
   const pixel = (y * w + x) * 4;
   const target = (x * h + (h - 1 - y)) * 4;
   rotated[target] = rotated[target + 1] = rotated[target + 2] = pixels[pixel];
  }
  pixels = rotated;
  [w, h] = [h, w];
 }
 return undefined;
}
