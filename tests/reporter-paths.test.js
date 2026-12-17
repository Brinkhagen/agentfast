import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { filesFromVitest } from '../benchmarks/reporter-paths.mjs';

test('canonical reporter paths match an aliased temp directory and reject siblings', t => {
  const parent = mkdtempSync(join(tmpdir(),'af-reporter-'));
  t.after(() => rmSync(parent,{recursive:true,force:true}));
  const project = join(parent,'long project name'), alias = join(parent,'alias');
  mkdirSync(join(project,'tests'), {recursive:true});
  symlinkSync(project,alias,process.platform === 'win32' ? 'junction' : 'dir');
  const file = join(project,'tests','math.test.ts');
  writeFileSync(file,'');
  const input = {testResults:[{name:realpathSync.native(file)},{name:join(alias,'tests','math.test.ts')}]};
  assert.deepEqual(filesFromVitest(alias,input),['tests/math.test.ts']);
  const outside = join(parent,'outside.test.js');
  writeFileSync(outside,'');
  assert.throws(()=>filesFromVitest(alias,{testResults:[{name:outside}]}),/outside/);
});
