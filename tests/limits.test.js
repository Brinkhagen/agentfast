import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { LIMITS, discover, selectPlan } from '../src/analyze.js';
import { parseStatus, GitError } from '../src/git.js';
import { analyzeSymbolChanges } from '../src/symbols.js';
import { previewSymbolConsumers } from '../src/symbol-consumers.js';

let typescript;
try { typescript = createRequire(import.meta.url)('typescript'); } catch { /* optional profile */ }

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'af-bounds-'));
  t.after(() => rmSync(root, { recursive:true, force:true }));
  const put = (path, data) => writeFileSync(join(root, path), data);
  put('x.js', 'export const x=1;');
  put('x.test.js', "import './x.js';");
  const plan = (limits = {}) => selectPlan(root, 'HEAD', [{path:'x.js',status:'modified'}],
    {limits:{...LIMITS,...limits}});
  return {root, put, plan};
}

test('discovery bounds files and records failed directory reads', t => {
  const {root} = fixture(t);
  const readDirectory = n => () => Array.from({length:n}, (_, i) => ({
    name:String(i), isFile:()=>true, isSymbolicLink:()=>false, isDirectory:()=>false
  }));
  assert.equal(discover(root, {readDirectory:readDirectory(12000)}).truncated,false);
  assert.equal(discover(root, {readDirectory:readDirectory(12001)}).truncated,true);
  const plan = selectPlan(root,'HEAD',[{path:'x.js',status:'modified'}], {
    readDirectory:()=>{throw Error('denied');}
  });
  assert.equal(plan.decision.reason,'INCOMPLETE_DEPENDENCY_GRAPH');
  assert.match(plan.diagnostics[0].reason,/unreadable directory/);
});
test('byte, edge, time, directory and file budgets fail closed', t => {
  const {put, plan} = fixture(t);
  put('x.js',' '.repeat(524288));
  assert.equal(plan().decision.mode,'targeted');
  put('x.js',' '.repeat(524289));
  assert.equal(plan().decision.reason,'INCOMPLETE_DEPENDENCY_GRAPH');
  put('x.js','x');
  assert.equal(plan({bytes:17,edges:1,files:2,directories:1}).decision.mode,'targeted');
  for (const limit of [{bytes:16},{edges:0},{milliseconds:0},{directories:0},{files:1}])
    assert.equal(plan(limit).decision.reason,'SCAN_LIMIT_REACHED');
  put('x.js',Array.from({length:30},(_,i)=>"import './missing"+i+"';").join('\n'));
  assert.equal(plan().diagnostics.length,20);
});
test('porcelain preserves paths, staged changes, conflicts and invalid history', () => {
  const header = '# branch.oid abc\0';
  const records = parseStatus(header+'1 MM N... a b c d e a b.js\0u UU N... a b c d e f g conflict.js\0');
  assert.equal(records[0].path,'a b.js');
  assert.equal(records[0].partial,true);
  assert.equal(records[1].status,'unmerged');
  for (const text of ['# branch.oid (initial)\0',header+'? ../a.js\0',header+'2 R.\0'])
    assert.throws(()=>parseStatus(text),GitError);
});
test('JS specifier can resolve to TS and reports a route through a re-export', t => {
  const {root,put} = fixture(t);
  put('source.ts','export const x=1;');
  put('index.ts',"export * from './source.js';");
  put('spec.test.ts',"import { x } from './index';");
  const p = selectPlan(root,'HEAD',[{path:'source.ts',status:'modified'}]);
  assert.deepEqual(p.evidence[0].route,['source.ts','index.ts','spec.test.ts']);
  assert.deepEqual(p.affectedTests,['spec.test.ts']);
});
test('optional preview respects changed module, file and edge boundaries', {skip:!typescript}, t => {
  const {root,put} = fixture(t);
  const changes = [];
  for (let i=0;i<1022;i++) {
    const path='m'+i+'.ts';
    put(path,'export const y=1;');
    changes.push({path,status:'added'});
  }
  const symbols = n => analyzeSymbolChanges(root,'HEAD',changes.slice(0,n),{typescript});
  assert.equal(symbols(128).changes.length,128);
  assert.equal(symbols(129).status,'inconclusive');
  const consumers = () => previewSymbolConsumers(root,[],{typescript});
  put('x.test.js',"import './x.js';\n".repeat(12000));
  assert.equal(consumers().scannedEdges,12000);
  put('x.test.js',"import './x.js';\n".repeat(12001));
  assert.match(consumers().diagnostics[0].reason,/edge limit/);
  put('extra.ts','');
  assert.match(consumers().diagnostics[0].reason,/module limit/);
});

test('preview respects a truncated primary inventory and never broadens the scan', {skip:!typescript}, t => {
  const {root} = fixture(t);
  const discovery = {files:[], diagnostics:[], truncated:true};
  const result = analyzeSymbolChanges(root,'HEAD',[{path:'x.js',status:'added'}],{typescript, discovery});
  assert.deepEqual(result.changes,[]);
  assert.match(result.diagnostics[0].reason,/outside.*inventory/);
  assert.equal(result.consumerPreview.status,'inconclusive');
  assert.match(result.consumerPreview.diagnostics[0].reason,/limit/);
  assert.deepEqual(result.consumerPreview.candidates,[]);
});
