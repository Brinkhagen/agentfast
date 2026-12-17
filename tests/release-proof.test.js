import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyEnvironment, verifyRelease, verifyApproval, verifyDistribution, verifyChecks } from '../scripts/release-proof.mjs';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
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
// Independent job fixture, based on GitHub job names from the PR 25 checks.
const expectedJobs = [
  ['ubuntu-latest','windows-latest','macos-latest'].flatMap(os=>[
    'package ('+os+')', ...[20,22,24,26].map(node=>'Node '+node+' / '+os)
  ]),
  ['analyze'],
  [20,22,24,26].map(node=>'TypeScript AST preview (Node '+node+')'),
  ['Synthetic fixtures / Node 22'],
  ['ubuntu-latest','windows-latest'].map(os=>'Native Vitest changed vs AgentFast advisory ('+os+')')
];
const release={tag_name:'v'+version,published_at:'2026-12-12T00:00:00Z',
  assets:[{name:'brinkhagen-agentfast-'+version+'.tgz',digest:'sha256:'+digest}]};
const reviewers = { type:'required_reviewers', prevent_self_review:true, reviewers:[{type:'User',reviewer:{id:123}}] };
const environment = { name:'github-release', protection_rules:[reviewers], deployment_branch_policy:{custom_branch_policies:true} };
const policies = {total_count:1, branch_policies:[{name:'main', type:'branch'}]};

test('publication requires an existing main-only environment with independent review',()=>{
  verifyEnvironment('github-release',environment,policies);
  for (const change of [{name:'other'}, {protection_rules:[]}, {deployment_branch_policy:null},
    {protection_rules:[{...reviewers,prevent_self_review:false}]}, {protection_rules:[{...reviewers,reviewers:[]}]}])
    assert.throws(()=>verifyEnvironment('github-release',{...environment,...change},policies));
  for (const change of [{total_count:2},{branch_policies:[{name:'main',type:'tag'}]},
    {branch_policies:[{name:'*',type:'branch'}]}, {branch_policies:[]}])
    assert.throws(()=>verifyEnvironment('github-release',environment,{...policies,...change}));
});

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

test('read-only proof checks a real two-commit history against simulated GitHub and registry APIs', async t=>{
  const root=mkdtempSync(join(tmpdir(),'af-proof-'));
  const original=process.cwd();
  const env=process.env;
  const fetchOriginal=globalThis.fetch;
  t.after(()=>{
    globalThis.fetch=fetchOriginal;
    process.env=env;
    process.chdir(original);
    rmSync(root,{recursive:true,force:true});
  });
  process.chdir(root);
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:'pipe'}).trim();
  const commit=()=>{
    git('add','.');
    git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','candidate');
    return git('rev-parse','HEAD');
  };
  git('init','-q');
  mkdirSync('config');
  mkdirSync('.github');
  const put=(path,data)=>writeFileSync(path,JSON.stringify(data));
  const path='config/release-calendar.json';
  put('package.json',approval.pkg);
  put('package-lock.json',approval.lock);
  put('.github/RELEASE_NOTES_v'+version+'.md','approved');
  const historical={...plan,targetAt:'2020-01-01T00:00:00Z'};
  put(path,{...before,milestones:[historical]});
  const approvedFor=commit();
  put(path,{...before,milestones:[{...historical,status:'approved',approvedFor}]});
  const head=commit();
  writeFileSync('package.tgz','synthetic');
  const hash=createHash('sha256').update('synthetic').digest('hex');
  process.env={...env,MODE:'github',VERSION:version,GITHUB_SHA:head,GITHUB_REF:'refs/heads/main',
    GITHUB_REPOSITORY:'Brinkhagen/agentfast',GH_TOKEN:'fixture',GITHUB_OUTPUT:'output',ARCHIVE:'package.tgz'};
  let published=false, outage=false, configured=false, jobFault;
  globalThis.fetch=async (url,options)=>{
    assert.equal(options.method,undefined);
    const ok=value=>Response.json(value);
    const missing=()=>Response.json({error:'not found'},{status:404});
    if (url.startsWith('https://registry.npmjs.org/')) {
      assert.equal(options.headers,undefined);
      return missing();
    }
    assert.ok(url.startsWith('https://api.github.com/repos/Brinkhagen/agentfast/'));
    if (url.includes('/environments/')) {
      if (!configured) return missing();
      const name = process.env.MODE === 'npm' ? 'npm-production' : 'github-release';
      assert.ok(url.includes('/environments/'+name));
      return ok(url.endsWith('/deployment-branch-policies') ? policies : {...environment,name});
    }
    if (url.includes('/actions/runs?')) return ok({total_count:checks.length,
      workflow_runs:checks.map(run=>({...run,head_sha:head}))});
    const jobRequest = url.match(/\/actions\/runs\/(\d+)\/jobs\?/);
    if (jobRequest) {
      const id = Number(jobRequest[1]);
      const jobs = expectedJobs[id].map(name=>({name,head_sha:head,run_id:id,status:'completed',conclusion:'success'}));
      const response = {total_count:jobs.length,jobs};
      if (id===0 && jobFault) jobFault(response);
      return ok(response);
    }
    if (url.includes('/releases/tags/')) {
      if (outage) return new Response(null,{status:503});
      return published ? ok({...release,assets:[{...release.assets[0],digest:'sha256:'+hash}]}) : missing();
    }
    if (url.includes('/git/ref/tags/') && !published) return missing();
    return ok({object:{type:'commit',sha:head}});
  };
  await assert.rejects(verifyRelease(),/404/);
  configured=true;
  for (const corrupt of [
    ({jobs})=>{jobs[0].conclusion='skipped';},
    ({jobs})=>{jobs[0].head_sha=parent;},
    ({jobs})=>{jobs[0].run_id=99;},
    ({jobs})=>{jobs[0].name=jobs[1].name;},
    response=>{response.jobs.pop(); response.total_count--;},
    response=>{response.total_count++;}
  ]) {
    jobFault=corrupt;
    await assert.rejects(verifyRelease(),/job/i);
  }
  jobFault=undefined;
  await verifyRelease();
  assert.ok(readFileSync('output','utf8').includes('digest='+hash));
  outage=true;
  await assert.rejects(verifyRelease(),/503/);
  outage=false;
  published=true;
  await assert.rejects(verifyRelease(),/release exists/);
  process.env.MODE='npm';
  await verifyRelease();
  writeFileSync('package.tgz','changed');
  await assert.rejects(verifyRelease(),/digest mismatch/);
});
