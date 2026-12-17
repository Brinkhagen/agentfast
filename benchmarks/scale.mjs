// Run only with trusted CLI builds. The synthetic target never executes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const [before, after, output] = process.argv.slice(2);
if (!before || !after || !output) throw Error('Expected baseline CLI, candidate CLI and output file');
const builds = [before, after].map(file => resolve(file));
const preview = process.argv.includes('--preview');
const sizes = process.argv.includes('--largest') ? [5000] : [100, 1000, 5000];
const root = mkdtempSync(join(tmpdir(), 'af-scale-'));
const hook = join(root, 'measure.cjs');
const rss = join(root, 'rss.txt');
const git = (...args) => execFileSync('git', args, {cwd: root, stdio: 'pipe'});
const put = (path, data) => writeFileSync(join(root, path), data);
const samples = [];
const iterations = Number(process.env.AGENTFAST_BENCH_ITERATIONS || 30);
assert.ok(Number.isInteger(iterations) && iterations >= 3 && iterations <= 100);
try {
  put('measure.cjs', "process.on('exit',()=>require('node:fs').writeFileSync(process.env.AF_RSS,String(process.resourceUsage().maxRSS)))");
  put('.gitignore', 'measure.cjs\nrss.txt\n');
  git('init','-q');
  git('config','core.autocrlf','false');
  put('x.test.js', "import './x.js';\n");
  let modules = 0;
  for (const size of sizes) {
    while (modules < size - 2) put('m' + modules++ + '.js', "import './x.js';\n");
    put('x.js','export const x=1;\n');
    put('README.md','initial\n');
    git('add','.');
    git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','baseline');
    for (const kind of preview ? ['source'] : ['clean','docs','source']) {
      if (kind === 'docs') put('README.md','changed\n');
      if (kind === 'source') {
        put('README.md','initial\n');
        put('x.js','export const x=2;\n');
      }
      for (let i = 0; i <= iterations; i++) {
        for (const build of i % 2 ? [0,1] : [1,0]) {
          const start = performance.now();
          const raw = execFileSync(process.execPath, ['--require',hook,builds[build],'check','--json',...(preview ? ['--symbol-impact'] : [])], {
            cwd: root, env: {...process.env, AF_RSS:rss}, timeout: 60000, encoding:'utf8'
          });
          const ms = performance.now() - start;
          const plan = JSON.parse(raw);
          assert.equal(plan.decision.reason, {clean:'NO_CHANGES',docs:'DOCUMENTATION_ONLY',source:'AFFECTED_TESTS_FOUND'}[kind]);
          assert.deepEqual(plan.affectedTests, kind === 'source' ? ['x.test.js'] : []);
          if (preview) {
            assert.equal(plan.symbolImpact.status,'preview');
            const consumers = plan.symbolImpact.consumerPreview;
            if (size > 1024) assert.equal(consumers.status,'inconclusive');
            else assert.ok(consumers.candidates[0].possibleTests.includes('x.test.js'));
          }
          if (i) samples.push({ size, kind, build, ms, peakKiB:Number(readFileSync(rss,'utf8')) });
        }
      }
      for (const build of [0,1]) {
        const rows = samples.filter(r => r.size === size && r.kind === kind && r.build === build);
        const times = rows.map(r => r.ms).sort((a,b) => a-b);
        const at = p => Math.round(times[Math.ceil(p * iterations) - 1]);
        console.log(size,kind,build,at(0.5),at(0.95),Math.max(...rows.map(r => r.peakKiB)));
      }
    }
  }
  writeFileSync(output, JSON.stringify({node:process.version,platform:process.platform,preview,iterations,samples}, null, 2)+'\n',{flag:'wx'});
} finally {
  rmSync(root,{recursive:true,force:true});
}
