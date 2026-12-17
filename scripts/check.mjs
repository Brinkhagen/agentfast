import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

for (const dir of ['bin','src','scripts','tests','examples','benchmarks']) {
  for (const file of readdirSync(dir).filter(name => /\.m?js$/.test(name))) {
    execFileSync(process.execPath, ['--check', join(dir,file)], {stdio:'inherit'});
  }
}
