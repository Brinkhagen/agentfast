import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const pkg = JSON.parse(readFileSync('package.json','utf8'));
const lock = JSON.parse(readFileSync('package-lock.json','utf8'));
assert.equal(pkg.name, '@brinkhagen/agentfast');
assert.equal(pkg.license, 'MIT');
assert.equal(pkg.bin.agentfast, './bin/agentfast.js');
assert.equal(pkg.publishConfig.access, 'public');
assert.deepEqual(Object.keys(pkg.dependencies || {}), []);
for (const record of [lock,lock.packages['']]) {
  assert.equal(record.name,pkg.name);
  assert.equal(record.version,pkg.version);
}
const expected = [
  'LICENSE','README.md','bin/agentfast.js','package.json','schema/check-v1.json',
  'src/aliases.js','src/analyze.js','src/astro.js','src/cli.js','src/git.js','src/imports.js',
  'src/report.js','src/resolution.js','src/symbol-consumers.js','src/symbols.js','src/workspaces.js'
].sort();
const npm = process.env.npm_execpath || (process.platform === 'win32' ?
  join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js') : null);
const run = (exe,args,cwd) => execFileSync(exe,args,{cwd,encoding:'utf8',timeout:60000,windowsHide:true,stdio:'pipe'});
const npmRun = (args,cwd) => npm ? run(process.execPath,[npm,...args],cwd) : run('npm',args,cwd);
const root = mkdtempSync(join(tmpdir(),'af-package-'));
try {
  const dest = resolve(process.argv[2] || root);
  const filename = 'brinkhagen-agentfast-' + pkg.version + '.tgz';
  const file = join(dest,filename);
  assert.ok(!existsSync(file),'refuse to overwrite archive');
  const [pack] = JSON.parse(npmRun(['pack','--ignore-scripts','--json','--pack-destination',dest],process.cwd()));
  assert.equal(pack.filename,filename);
  assert.deepEqual(pack.files.map(f=>f.path).sort(),expected);
  const bytes = readFileSync(file);
  const digest = createHash('sha256').update(bytes).digest('hex');
  assert.equal(pack.integrity,'sha512-'+createHash('sha512').update(bytes).digest('base64'));
  const put = (path, body) => writeFileSync(join(root,path),body);
  put('package.json','{"name":"consumer","private":true,"scripts":{"version-check":"agentfast --version"}}');
  put('.gitignore','node_modules/\n*.tgz\n');
  npmRun(['install','--offline','--ignore-scripts','--no-fund','--no-audit',file],root);
  assert.equal(npmRun(['run','--silent','version-check'],root).trim(),pkg.version);
  const cli = join(root,'node_modules/@brinkhagen/agentfast/bin/agentfast.js');
  const git = (...args) => run('git',args,root);
  git('init','-q');
  put('x.js','export const x=1;');
  put('x.test.js',"import './x.js';");
  git('add','.');
  git('-c','user.name=Fixture','-c','user.email=test@example.invalid','commit','-qm','initial');
  function invoke(args, expectedExit=0) {
    const child = spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8',timeout:20000});
    assert.equal(child.status,expectedExit,child.stderr || child.stdout);
    return child.stdout;
  }
  assert.match(invoke(['--help']),/AgentFast/);
  assert.equal(JSON.parse(invoke(['doctor','--json'])).packageName,'consumer');
  const plan = (exit=0) => JSON.parse(invoke(['check','--json','--fail-on-full'],exit));
  assert.equal(plan().decision.mode,'none');
  put('x.js','export const x=2;');
  assert.equal(plan().decision.mode,'targeted');
  assert.deepEqual(plan().affectedTests,['x.test.js']);
  put('auth.js','export const protectedValue=1;');
  assert.equal(plan(2).decision.mode,'full');
  invoke(['check','--base','missing-ref'],1);
  console.log(JSON.stringify({filename,files:expected.length,sha256:digest,integrity:pack.integrity}));
} finally {
  rmSync(root,{recursive:true,force:true});
}
