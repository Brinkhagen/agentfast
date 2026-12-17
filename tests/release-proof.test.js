import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyApproval, verifyDistribution, verifyChecks } from '../scripts/release-proof.mjs';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const sha='a'.repeat(40), parent='b'.repeat(40), digest='c'.repeat(64), version='0.8.0';
const name='@brinkhagen/agentfast';
const plan={version,status:'planned',targetAt:'2026-12-11T10:30:00Z'};
const before={schemaVersion:1,timezone:'Europe/Berlin',milestones:[plan]};
const calendar={...before,milestones:[{...plan,status:'approved',approvedFor:parent}]};
const approval={before,calendar,parent,files:['config/release-calendar.json'],version,notes:'Reviewed',
  now:new Date('2026-12-12T00:00:00Z'),pkg:{name,version,license:'MIT',publishConfig:{access:'public'}},
  lock:{name,version,packages:{'':{name,version}}}};
const checks=['ci','codeql','symbols','benchmarks','vitest-comparison'].map((file,id)=>({
  id,path:'.github/workflows/'+file+'.yml',head_sha:sha,head_branch:'main',event:'push',
  status:'completed',conclusion:'success'
}));
const release={tag_name:'v'+version,published_at:'2026-12-12T00:00:00Z',
  assets:[{name:'brinkhagen-agentfast-'+version+'.tgz',digest:'sha256:'+digest}]};
const github={mode:'github',sha,main:sha,version,digest,release:null};
const npm={...github,mode:'npm',tag:sha,release,registryStatus:404};

test('approved, due and verified candidate reaches only a simulated publisher',()=>{
  const simulated=[];
  for(const candidate of [github,npm]){
    verifyApproval(approval);
    verifyChecks(sha,checks);
    verifyDistribution(candidate);
    simulated.push(candidate.mode);
  }
  assert.deepEqual(simulated,['github','npm']);
});
test('unapproved, premature, stale, mixed or incomplete approval cannot publish',()=>{
  for(const change of [{calendar:before},{now:new Date(0)},{parent:sha},{notes:'  '},
    {files:[...approval.files,'src/cli.js']},{version:'01.2.3'},{lock:{...approval.lock,version:'0.7.0'}}])
    assert.throws(()=>verifyApproval({...approval,...change}));
});
test('all exact workflow paths must pass and the newest push wins',()=>{
  for(const change of [{head_sha:parent},{event:'pull_request'},{head_branch:'other'},{status:'queued'},
    {conclusion:'failure'},{path:'other/ci.yml'}])
    assert.throws(()=>verifyChecks(sha,[{...checks[0],...change},...checks.slice(1)]));
  assert.throws(()=>verifyChecks(sha,[...checks,{...checks[0],id:99,status:'in_progress'}]));
});
test('tag mismatch, main drift, duplicate, digest and registry errors block publication',()=>{
  for(const change of [{tag:parent},{main:parent},{release}])
    assert.throws(()=>verifyDistribution({...github,...change}));
  for(const change of [{tag:parent},{digest:'1'.repeat(64)},{release:null},{release:{...release,draft:true}},
    ...[200,401,403,429,500].map(registryStatus=>({registryStatus}))])
    assert.throws(()=>verifyDistribution({...npm,...change}));
});
test('gate CLI writes machine outputs and summary without publication',t=>{
  const dir=mkdtempSync(join(tmpdir(),'af-gate-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const output=join(dir,'output'),summary=join(dir,'summary');
  const result=JSON.parse(execFileSync(process.execPath,['scripts/release-gate.mjs'],{
    env:{...process.env,GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:summary},encoding:'utf8'
  }));
  assert.match(readFileSync(output,'utf8'),new RegExp('^publish='+result.publish));
  assert.match(readFileSync(summary,'utf8'),/AgentFast release gate/);
});
