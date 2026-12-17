import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { selectPlan } from '../src/analyze.js';

const x = 'export const x=1;\n';
const base = { 'src/x.js': x, 'a.test.js': "import {x} from './src/x.js';" };
function fixture(t, files = base) {
  const root = mkdtempSync(join(tmpdir(), 'af-policy-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function put(path, data) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), data);
  }
  for (const [file, text] of Object.entries(files)) put(file, text);
  const plan = (...paths) => selectPlan(root, 'HEAD', paths.map(path => ({ path, status: 'modified' })));
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' }).toString();
  function commit() {
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'base');
  }
  function check(exit) {
    const result = spawnSync(process.execPath, [resolve('bin/agentfast.js'), 'check', '--json', '--fail-on-full'],
      { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, exit, result.stderr || result.stdout);
    const report = JSON.parse(result.stdout);
    assert.equal(report.decision.mode, exit === 2 ? 'full' : 'targeted');
    return report;
  }
  return { root, plan, put, git, commit, check };
}

for (const [path, risk] of [['auth/login.ts', 'AUTH_CHANGE'], ['migrations/1.sql', 'SCHEMA_CHANGE'],
  ['package.json', 'CONFIG_CHANGE'], ['payments/order.js', 'PAYMENT_CHANGE']]) {
  test('F1 risk overrides docs for ' + path, t => {
    const f = fixture(t);
    f.commit();
    f.put('docs/' + path, '{}');
    const p = f.check(2);
    assert.deepEqual(p.affectedTests,[]);
    assert.equal(p.decision.reason, 'HIGH_RISK_CHANGE');
    assert.equal(p.risks[0].code, risk);
    assert.equal(p.decision.mode, 'full');
  });
}
test('F2 executable docs are analyzed, passive README stays passive', t => {
  const f = fixture(t, { 'docs/app.js': x, 'docs/page.mdx': 'text', 'README.md': 'text' });
  assert.equal(f.plan('docs/app.js').decision.reason, 'NO_MATCHING_TESTS');
  assert.equal(f.plan('docs/page.mdx').decision.mode, 'full');
  assert.equal(f.plan('README.md').decision.mode, 'none');
});
test('F3 rename retains the original security risk', t => {
  const f = fixture(t, { 'src/auth/session.js': x });
  f.commit();
  f.git('mv', 'src/auth/session.js', 'README.md');
  const p = f.check(2);
  assert.equal(p.risks[0].path, 'src/auth/session.js');
  assert.equal(p.decision.reason, 'HIGH_RISK_CHANGE');
});
test('F4 staged authentication change hidden by worktree is still reported', t => {
  const f = fixture(t, { 'src/auth/session.js': x });
  f.commit();
  f.put('src/auth/session.js', 'export const x=2;');
  f.git('add', '.');
  f.put('src/auth/session.js', x);
  assert.equal(f.git('diff', '--name-only', 'HEAD'), '');
  assert.equal(f.check(2).risks[0].code, 'AUTH_CHANGE');
});
test('F5 each changed source needs a route to a test', t => {
  const f = fixture(t, { ...base, 'src/y.js': x });
  const p = f.plan('src/x.js', 'src/y.js');
  assert.equal(p.decision.mode, 'full');
  assert.ok(p.diagnostics.some(d => d.path === 'src/y.js'));
});
test('F6 deleted tests cannot be candidates', t => {
  const f = fixture(t);
  f.commit();
  unlinkSync(join(f.root, 'a.test.js'));
  const p = f.check(2);
  assert.equal(p.decision.reason, 'STRUCTURAL_CHANGE');
  assert.deepEqual(p.affectedTests, []);
});
test('F7 unresolved test-only edit requires full', t => {
  const f = fixture(t, { ...base, 'a.test.js': "import './missing.js';" });
  assert.equal(f.plan('a.test.js').decision.reason, 'INCOMPLETE_DEPENDENCY_GRAPH');
});
test('F8 setup is not a test', t => {
  const f = fixture(t, { 'src/x.js': x, 'tests/setup.js': "import '../src/x.js';" });
  const p = f.plan('src/x.js');
  assert.equal(p.decision.mode, 'full');
  assert.deepEqual(p.affectedTests, []);
});
for (const [label, statement] of [
  ['F9 multiline', "import {\n x\n} from './src/x.js';"],
  ['F9 compact', "import{x}from'./src/x.js';"],
  ['F12 spaced literal', "import( './src/x.js' );"],
  ['re-export', "export{x as value}from './src/x.js';"],
  ['CommonJS', "const value=require( /* comment */ './src/x.js' );"]
]) {
  test(label + ' retains both consumers', t => {
    const f = fixture(t, { ...base, 'b.test.js': statement });
    f.commit();
    f.put('src/x.js','export const x=2;');
    const p = f.check(0);
    assert.equal(p.decision.reason,'AFFECTED_TESTS_FOUND');
    assert.deepEqual(p.risks,[]);
    assert.deepEqual(p.affectedTests, ['a.test.js', 'b.test.js']);
    assert.equal(p.decision.mode, 'targeted');
  });
}
for (const call of ["import('./src/' + 'x.js')", "require('./src/' + name)", 'import(path)']) {
  test('F10 computed call requires full ' + call, t => {
    const f = fixture(t, { ...base, 'b.test.js': call });
    f.commit();
    f.put('src/x.js','export const x=2;');
    const p = f.check(2);
    assert.equal(p.decision.reason,'INCOMPLETE_DEPENDENCY_GRAPH');
    assert.ok(p.diagnostics.some(d=>d.path==='b.test.js'));
  });
}
test('F11 comments and quoted examples create no edges', t => {
  const f = fixture(t, { ...base, 'b.test.js': `// import './missing.js';
    /* require('./src/x.js') */ const example = "import './missing.js'";` });
  const p = f.plan('src/x.js');
  assert.equal(p.decision.mode, 'targeted');
  assert.deepEqual(p.affectedTests, ['a.test.js']);
});
test('F13 tracked test in an excluded directory requires review', t => {
  const f = fixture(t, { ...base, 'build/b.test.js': "import '../src/x.js';" });
  f.commit();
  f.put('src/x.js', 'export const x=2;');
  const p = f.check(2);
  assert.ok(p.diagnostics.some(d => d.path === 'build/b.test.js'));
});
test('F14 ambiguous extensionless resolution requires full', t => {
  const f = fixture(t, { ...base, 'src/x.ts': x, 'b.test.js': "import {x} from './src/x';" });
  assert.equal(f.plan('src/x.js').decision.reason, 'INCOMPLETE_DEPENDENCY_GRAPH');
});

test('non-HEAD comparison retains committed changes and a separate index edit', t => {
  const f = fixture(t);
  f.commit();
  const sha=f.git('rev-parse','HEAD').trim();
  f.put('src/x.js','export const x=2;');
  f.commit();
  const report=()=>JSON.parse(execFileSync(process.execPath,[resolve('bin/agentfast.js'),'check','--base',sha,'--json'],{cwd:f.root}));
  assert.deepEqual(report().affectedTests,['a.test.js']);
  f.put('src/auth/session.js',x);
  f.git('add','.');
  assert.equal(report().decision.reason,'HIGH_RISK_CHANGE');
});

test('Git conflict and an unborn branch cannot produce a targeted plan', t => {
  const f=fixture(t);
  f.git('init','-q');
  const cli=resolve('bin/agentfast.js');
  const run=()=>spawnSync(process.execPath,[cli,'check','--json','--fail-on-full'],{cwd:f.root,encoding:'utf8'});
  assert.equal(run().status,1);
  f.commit();
  f.git('checkout','-qb','other');
  f.put('src/x.js','export const x=2;');
  f.commit();
  f.git('checkout','-q','-');
  f.put('src/x.js','export const x=3;');
  f.commit();
  assert.throws(()=>f.git('-c','user.name=Test','-c','user.email=test@example.invalid','merge','other'));
  const p=f.check(2);
  assert.equal(p.decision.reason,'STRUCTURAL_CHANGE');
  assert.equal(p.changes[0].status,'unmerged');
});

test('no color and no overwrites under explicit output options', t => {
  const f=fixture(t);
  f.commit();
  f.put('src/x.js','export const x=2;');
  const cli=resolve('bin/agentfast.js');
  const options={cwd:f.root,env:{...process.env,NO_COLOR:'1'},encoding:'utf8'};
  assert.doesNotMatch(execFileSync(process.execPath,[cli,'check'],options),/\x1b/);
  const out=join(f.root,'result.json');
  const write=()=>spawnSync(process.execPath,[cli,'check','--json','--output',out],options);
  assert.equal(write().status,0);
  assert.equal(write().status,1);
});

for (const statement of ["const load = require; load('./src/x.js');", "import.meta['glob']('./src/*.js');",
  "export * from './src/missing.js';"]) {
  test('unresolved second consumer broadens the plan for ' + statement,t=>{
    const f = fixture(t,{...base,'b.test.js':statement});
    const p = f.plan('src/x.js');
    assert.equal(p.decision.reason,'INCOMPLETE_DEPENDENCY_GRAPH');
    assert.ok(p.diagnostics.some(d=>d.path==='b.test.js'));
  });
}
