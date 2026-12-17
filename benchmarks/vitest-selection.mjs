#!/usr/bin/env node
/**
 * Controlled, reproducible comparison of AgentFast's advisory decision and
 * Vitest's native Git-based and related-file test selection on the SAME temporary TS fixture.
 * Requires npm registry access for a one-time pinned Vitest installation.
 * Does not compare speed; Vitest executes tests, AgentFast does not.
 */
import { createRequire } from 'node:module';
import { filesFromVitest } from './reporter-paths.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const agentfast = join(repo, 'bin/agentfast.js');
const root = mkdtempSync(join(tmpdir(), 'agentfast-vitest-compare-'));
const outputIndex = process.argv.indexOf('--output');
if (outputIndex < 0 && process.argv.length > 2) throw new Error('Only --output <path> is supported.');
if (outputIndex >= 0 && (outputIndex !== 2 || !process.argv[3] || process.argv.length !== 4)) throw new Error('Expected --output <path>.');

function put(path, body) {
  const absolute = join(root, path);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, body, 'utf8');
}
function call(program, args, { cwd = root, timeout = 120000, expectedExit = 0 } = {}) {
  const begin = process.hrtime.bigint();
  const r = spawnSync(program, args, { cwd, encoding: 'utf8', windowsHide: true, shell: false, timeout, maxBuffer: 8 * 1024 * 1024 });
  const elapsedMs = Number(process.hrtime.bigint() - begin) / 1e6;
  if (r.error || r.status !== expectedExit) throw new Error([program, ...args].join(' ') + '\n' + (r.error?.message || r.stderr || r.stdout || 'exit=' + r.status));
  return { text: r.stdout, elapsedMs: Number(elapsedMs.toFixed(2)) };
}

try {
  for (const name of ['package.json','package-lock.json']) {
    put(name, readFileSync(join(repo,'benchmarks/toolchain',name)));
  }
  put('.gitignore', 'node_modules/\n.vitest/\n');
  put('src/math.ts', 'export const add = (a: number, b: number) => a + b;\n');
  put('src/auth/session.ts', 'export const active = () => true;\n');
  put('tests/math.test.ts', "import { test, expect } from 'vitest';\nimport { add } from '../src/math.ts';\ntest('math', () => expect(add(1, 2)).toBe(3));\n");
  put('tests/session.test.ts', "import { test, expect } from 'vitest';\nimport { active } from '../src/auth/session.ts';\ntest('session', () => expect(active()).toBe(true));\n");
  // First install Vitest so its lockfile is part of the unchanged Git baseline.
  const npm = process.env.npm_execpath;
  const npmArgs = ['ci','--ignore-scripts','--no-audit','--no-fund'];
  if (npm || process.platform === 'win32') {
    const cli = npm || join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js');
    call(process.execPath, [cli,...npmArgs], { timeout:180000 });
  } else {
    call('npm', npmArgs, {timeout:180000});
  }
  const Ajv = createRequire(join(root,'package.json'))('ajv');
  const validate = new Ajv().compile(JSON.parse(readFileSync(join(repo,'schema/check-v1.json'),'utf8')));
  function checkReport(data) {
    assert.ok(validate(data), JSON.stringify(validate.errors));
    return data;
  }
  const legacy = JSON.parse(readFileSync(join(repo,'schema/example-v1.json'),'utf8'));
  checkReport(legacy);
  assert.equal(validate({...legacy,schemaVersion:2}),false);
  assert.equal(validate({...legacy,decision:{mode:'none'}}),false);
  const version = JSON.parse(readFileSync(join(root, 'node_modules/vitest/package.json'), 'utf8')).version;
  assert.equal(version, '5.1.0');
  call('git', ['init', '-q']);
  call('git', ['config', 'user.name', 'AgentFast Comparison']);
  call('git', ['config', 'user.email', 'test@example.invalid']);
  call('git', ['add', '.']);
  call('git', ['commit', '-qm', 'baseline']);

  for (const args of [['--json'],['--format','json','--symbol-impact']]) {
    const plan = checkReport(JSON.parse(call(process.execPath,[agentfast,'check',...args]).text));
    assert.equal(plan.decision.mode,'none');
  }
  const cases = [
    {
      id: 'ordinary-typescript',
      modifications: { 'src/math.ts': 'export const add = (a: number, b: number) => a + b + 0;\n' },
      agentfastMode: 'targeted',
      expectedVitestTests: ['tests/math.test.ts']
    },
    {
      id: 'auth-policy',
      modifications: { 'src/auth/session.ts': 'export const active = () => (true);\n' },
      agentfastMode: 'full',
      expectedVitestTests: ['tests/session.test.ts']
    },
    {
      id: 'unresolved-extra-import',
      modifications: {
        'src/math.ts': 'export const add = (a: number, b: number) => a + b + 0;\n',
        'src/broken.ts': "import './missing-file.ts';\n"
      },
      agentfastMode: 'full',
      expectedVitestTests: ['tests/math.test.ts']
    },
    {
      id: 'package-config-policy',
      modifications: {
        'package.json': JSON.stringify({ name: 'agentfast-vitest-comparison', version: '1.0.0', private: true, type: 'module', benchmarkNote: 1, devDependencies: { vitest: '5.1.0' } }, null, 2)
      },
      agentfastMode: 'full',
      // Vitest's config-trigger behavior can depend on installed version; record actual selection.
      expectedVitestTests: null
    }
  ];
  const results = [];
  for (const c of cases) {
    call('git', ['reset', '--hard', 'HEAD']);
    call('git', ['clean', '-fd']);
    for (const [path, body] of Object.entries(c.modifications)) put(path, body);
    const a = call(process.execPath, [agentfast, 'check', '--root', root, '--base', 'HEAD', '--format', 'json']);
    const advisory = checkReport(JSON.parse(a.text));
    if (advisory.decision.mode === 'full') call(process.execPath,[agentfast,'check','--fail-on-full'],{expectedExit:2});
    assert.equal(advisory.decision.mode, c.agentfastMode, c.id + ': unexpected AgentFast recommendation');
    const report = join(dirname(root), 'agentfast-vitest-' + process.pid + '-' + c.id + '.json');
    try {
      const v = call(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--changed', 'HEAD', '--reporter=json', '--outputFile', report], { timeout: 90000 });
      const selected = filesFromVitest(root, JSON.parse(readFileSync(report, 'utf8')));
      if (c.expectedVitestTests) assert.deepEqual(selected, c.expectedVitestTests, c.id + ': Vitest selection changed, review the fixture');
      let related = null;
      if (c.id === 'ordinary-typescript') {
        const relatedReport = join(dirname(root), 'agentfast-vitest-' + process.pid + '-related.json');
        try {
          call(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'related', 'src/math.ts', '--run', '--reporter=json', '--outputFile', relatedReport], { timeout: 90000 });
          related = filesFromVitest(root, JSON.parse(readFileSync(relatedReport, 'utf8')));
          assert.deepEqual(related, ['tests/math.test.ts'], 'Vitest related selection changed; review the fixture');
        } finally {
          rmSync(relatedReport, { force: true });
        }
      }
      results.push({ scenario: c.id, agentfast: { mode: advisory.decision.mode, reason: advisory.decision.reason, affectedTests: advisory.affectedTests, advisoryCliMs: a.elapsedMs }, vitest: { selectedAndExecutedTestFiles: selected, relatedSelectedAndExecutedTestFiles: related, executionWallMs: v.elapsedMs, version }, interpretation: 'Different tasks: AgentFast suggests verification policy; Vitest selects and runs tests.' });
    } finally {
      rmSync(report, { force: true });
    }
  }
  // A green quick test can conceal a failing second consumer. Check the full
  // suite first, then assert the precise failing file, not just a nonzero exit.
  call('git', ['reset','--hard','HEAD']);
  put('src/x.js','export const x=1;\n');
  put('a.test.js',"import { test, expect } from 'vitest';\nimport {x} from './src/x.js';\ntest('positive',()=>expect(x).toBeGreaterThan(0));\n");
  put('b.test.js',"import { test, expect } from 'vitest';\nimport {\n x\n} from './src/x.js';\ntest('one',()=>expect(x).toBe(1));\n");
  call('git',['add','.']);
  call('git',['commit','-qm','two consumers']);
  const oracleReport = join(root,'node_modules','oracle.json');
  function execute(args, expectedExit) {
    rmSync(oracleReport,{force:true});
    call(process.execPath,[join(root,'node_modules/vitest/vitest.mjs'),'run',...args,
      '--reporter=json','--outputFile',oracleReport], { expectedExit });
    const data = JSON.parse(readFileSync(oracleReport,'utf8'));
    const failures = filesFromVitest(root, {testResults:data.testResults.filter(x=>x.status==='failed')});
    assert.deepEqual(failures, expectedExit ? ['b.test.js'] : []);
    return filesFromVitest(root, data);
  }
  const baseline = execute([],0);
  call(process.execPath,[agentfast,'check','--base','missing-fixture-ref'], {expectedExit:1});
  assert.ok(baseline.includes('a.test.js') && baseline.includes('b.test.js'));
  put('src/x.js','export const x=2;\n');
  const plan = checkReport(JSON.parse(call(process.execPath,[agentfast,'check','--json']).text));
  assert.equal(plan.decision.mode,'targeted');
  assert.deepEqual(plan.affectedTests,['a.test.js','b.test.js']);
  const enhanced = checkReport(JSON.parse(call(process.execPath,[agentfast,'check','--format','json','--symbol-impact']).text));
  assert.deepEqual(enhanced.decision,plan.decision);
  assert.deepEqual(enhanced.affectedTests,plan.affectedTests);
  const quick = execute(['a.test.js'],0);
  const changed = execute(['--changed','HEAD'],1);
  const complete = execute([],1);
  assert.deepEqual(quick,['a.test.js']);
  assert.deepEqual(changed,plan.affectedTests);
  assert.deepEqual(complete,baseline);
  const oracle = {baseline,quick,changed,complete,recommended:plan.affectedTests,failed:['b.test.js']};
  console.log('Multiline consumer regression verified. Both changed and full runs caught b.test.js.');
  const previewStates = [enhanced.symbolImpact.status];
  if (process.env.AGENTFAST_EXPECT_PARSER)
    assert.equal(enhanced.symbolImpact.status,process.env.AGENTFAST_EXPECT_PARSER);
  if (enhanced.symbolImpact.status === 'preview') {
    function validatePreview(status) {
      const normal = checkReport(JSON.parse(call(process.execPath,[agentfast,'check','--json']).text));
      const extra = checkReport(JSON.parse(call(process.execPath,[agentfast,'check','--json','--symbol-impact']).text));
      assert.equal(extra.symbolImpact.status,status);
      assert.deepEqual(extra.decision,normal.decision);
      assert.deepEqual(extra.affectedTests,normal.affectedTests);
      previewStates.push(status);
    }
    put('src/x.js','export const x=;\n');
    validatePreview('partial');
    for (let i=0; i<128; i++) put('src/extra'+i+'.js','export const y=1;\n');
    validatePreview('inconclusive');
  } else assert.equal(enhanced.symbolImpact.status,'unavailable');
  const summary = {
    previewStates,
    oracle,
    methodology: 'same minimal TypeScript Git fixture, baseline HEAD, uncommitted changes, npm vitest 5.1.0',
    note: 'No speedup claim. AgentFast CLI time does not include running tests. Vitest wall time includes test execution. Full CI always mandatory.',
    node: process.version,
    platform: process.platform,
    vitest: version,
    cases: results
  };
  if (outputIndex >= 0) writeFileSync(resolve(process.argv[3]), JSON.stringify(summary, null, 2) + '\n');
  process.stdout.write('AGENTFAST / VITEST controlled test-selection comparison\n');
  for (const c of results) process.stdout.write(c.scenario + ': AgentFast=' + c.agentfast.mode + ' (' + c.agentfast.reason + '), Vitest ran=' + c.vitest.selectedAndExecutedTestFiles.join(', ') + '\n');
  process.stdout.write('Full required CI must still run. No speedup claim.\n');
} finally {
  rmSync(root, { recursive: true, force: true });
}
