/** Cuts a part out of a PNG, for looking at a capture closely. Usage: node scripts/crop.mjs <in.png> <out.png> x,y,w,h */
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from './page.mjs';
const [from, to, box] = process.argv.slice(2);
const [x, y, w, h] = box.split(',').map(Number);
const whole = PNG.sync.read(readFileSync(from));
const part = new PNG({ width: w, height: h });
PNG.bitblt(whole, part, x, y, w, h, 0, 0);
writeFileSync(to, PNG.sync.write(part));
