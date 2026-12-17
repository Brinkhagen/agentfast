// Read-only preflight. Never create a tag, release or registry entry here.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateCalendar } from './release-gate.mjs';

const repository = 'Brinkhagen/agentfast';
const packageName = '@brinkhagen/agentfast';
const calendarPath = 'config/release-calendar.json';
// Check individual job results as well as workflow summaries. A workflow
// can succeed with a skipped job or a reduced verification matrix.
const nodes = [20, 22, 24, 26];
const platforms = ['ubuntu-latest', 'windows-latest', 'macos-latest'];
const requiredJobs = {
  'ci.yml': platforms.flatMap(os => [
    ...nodes.map(node => 'Node ' + node + ' / ' + os), 'package (' + os + ')'
  ]),
  'codeql.yml': ['analyze'],
  'symbols.yml': nodes.map(node => 'TypeScript AST preview (Node ' + node + ')'),
  'benchmarks.yml': ['Synthetic fixtures / Node 22'],
  'vitest-comparison.yml': ['ubuntu-latest', 'windows-latest'].map(os =>
    'Native Vitest changed vs AgentFast advisory (' + os + ')')
};
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const shaPattern = /^[0-9a-f]{40}$/;
const git = (...args) => execFileSync('git', args, {encoding:'utf8',timeout:15000}).trim();
const readAt = (sha,path) => JSON.parse(git('show',sha+':'+path));

export function verifyApproval({ parent, before, calendar, files, version, pkg, lock, notes, now }) {
  assert.match(version,stable);
  assert.match(parent,shaPattern);
  assert.deepEqual(files,[calendarPath], 'approval commit may change only the calendar');
  const expected = structuredClone(before);
  const milestone = expected.milestones.find(m => m.version === version);
  assert.equal(milestone?.status,'planned','requires a planned predecessor');
  milestone.status = 'approved';
  milestone.approvedFor = parent;
  assert.deepEqual(calendar,expected,'approval must bind the exact parent and preserve the reviewed plan');
  assert.equal(pkg.name,packageName);
  assert.equal(pkg.version,version);
  assert.equal(lock.name,packageName);
  assert.equal(lock.packages[''].name,packageName);
  assert.equal(lock.packages[''].version,version);
  assert.equal(pkg.license,'MIT');
  assert.equal(pkg.publishConfig.access,'public');
  const gate = evaluateCalendar(calendar,{ packageVersion:version, lockVersion:lock.version,
    notesExist:()=>Boolean(notes.trim()), now });
  assert.equal(gate.publish,true,gate.reason);
}

export function verifyChecks(sha, runs) {
  assert.match(sha,shaPattern);
  return Object.keys(requiredJobs).map(file => {
    const run = runs.filter(r=>r.path === '.github/workflows/'+file && r.head_sha === sha &&
      r.event === 'push' && r.head_branch === 'main').sort((a,b)=>b.id-a.id)[0];
    assert.ok(run?.status === 'completed' && run.conclusion === 'success', 'Missing successful main push: '+file);
    assert.ok(Number.isSafeInteger(run.id), 'invalid workflow id');
    return { file, id: run.id };
  });
}

export function verifyJobs(sha, {file, id}, {jobs, total_count: total}) {
  assert.ok(Array.isArray(jobs) && total === jobs.length && total <= 100, 'incomplete job history');
  const passed = new Set();
  for (const job of jobs) {
    assert.ok(job.run_id === id && job.head_sha === sha && job.status === 'completed' &&
      job.conclusion === 'success', 'unverified job in ' + file);
    assert.ok(!passed.has(job.name), 'duplicate job in ' + file);
    passed.add(job.name);
  }
  for (const name of requiredJobs[file]) assert.ok(passed.has(name), 'missing required job ' + name);
}

export function verifyDistribution({ mode, sha, version, main, tag, release, digest, registryStatus }) {
  assert.match(sha,shaPattern);
  assert.match(version,stable);
  assert.match(digest,/^[0-9a-f]{64}$/);
  if (mode === 'github') {
    assert.equal(main,sha,'main advanced after review');
    assert.equal(release,null,'release exists');
    if (tag) assert.equal(tag,sha,'existing tag differs');
    return;
  }
  assert.equal(mode,'npm');
  assert.equal(tag,sha,'tag mismatch');
  assert.equal(release.tag_name,'v'+version);
  assert.ok(release.published_at && !release.draft && !release.prerelease,'expected a public stable release');
  const assets = release.assets.filter(a => a.name === 'brinkhagen-agentfast-'+version+'.tgz');
  assert.equal(assets.length,1);
  assert.equal(assets[0].digest,'sha256:'+digest,'release digest mismatch');
  assert.equal(registryStatus,404,'registry must confirm missing version');
}

export function verifyEnvironment(name, environment, policies) {
  assert.equal(environment.name, name);
  const review = environment.protection_rules.find(rule => rule.type === 'required_reviewers');
  assert.equal(review?.prevent_self_review, true, 'independent environment approval required');
  assert.ok(Array.isArray(review.reviewers) && review.reviewers.some(entry =>
    ['User', 'Team'].includes(entry.type) && Number.isInteger(entry.reviewer?.id)), 'no environment reviewers');
  assert.equal(environment.deployment_branch_policy?.custom_branch_policies, true);
  assert.equal(policies.total_count, 1, 'allow only main to deploy');
  assert.equal(policies.branch_policies.length, 1);
  assert.equal(policies.branch_policies[0].name, 'main');
  assert.equal(policies.branch_policies[0].type, 'branch');
}

async function github(path, optional = false) {
  const response = await fetch('https://api.github.com/repos/'+repository+'/'+path,{
    headers:{authorization:'Bearer '+process.env.GH_TOKEN,accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10'},
    signal:AbortSignal.timeout(15000), redirect:'error'
  });
  if (optional && response.status === 404) return null;
  if (!response.ok) throw Error('GitHub API failed with '+response.status);
  return response.json();
}

export async function verifyRelease() {
  const { MODE:mode, VERSION:version, GITHUB_SHA:head, GITHUB_REPOSITORY:repo,
    GITHUB_REF:ref, GH_TOKEN:token, GITHUB_OUTPUT:output, ARCHIVE:file } = process.env;
  assert.equal(repo,repository);
  assert.equal(ref,'refs/heads/main');
  assert.ok(token && output);
  assert.ok(['github','npm'].includes(mode));
  assert.match(version,stable);
  assert.match(head,shaPattern);
  assert.equal(git('rev-parse','HEAD'),head);
  const main = (await github('git/ref/heads/main')).object.sha;
  assert.equal(head,main,'run only from current main');
  // Referencing a nonexistent environment in a job can create it unprotected.
  // Verify the protections with read access before scheduling a publishing job.
  const environment = mode === 'github' ? 'github-release' : 'npm-production';
  const endpoint = 'environments/' + environment;
  verifyEnvironment(environment, await github(endpoint), await github(endpoint + '/deployment-branch-policies'));
  const remote = await github('git/ref/tags/v'+version, true);
  if (remote) assert.equal(remote.object.type,'commit','expected a lightweight release tag');
  const tag = remote?.object.sha;
  const sha = mode === 'github' ? head : tag;
  assert.match(sha,shaPattern);
  git('merge-base','--is-ancestor',sha,head);
  const parent = git('rev-parse',sha+'^1');
  verifyApproval({ parent, version, before:readAt(parent,calendarPath), calendar:readAt(sha,calendarPath),
    files:git('diff','--name-only',parent,sha,'--').split('\n'), pkg:readAt(sha,'package.json'),
    lock:readAt(sha,'package-lock.json'), notes:git('show',sha+':.github/RELEASE_NOTES_v'+version+'.md') });
  const result = await github('actions/runs?event=push&head_sha='+sha+'&per_page=100');
  assert.ok(result.total_count <= 100 && result.total_count === result.workflow_runs.length,
    'refuse incomplete workflow history');
  for (const run of verifyChecks(sha,result.workflow_runs)) {
    const jobs = await github('actions/runs/' + run.id + '/jobs?filter=latest&per_page=100');
    verifyJobs(sha, run, jobs);
  }
  const release = await github('releases/tags/v'+version, true);
  let registryStatus;
  if (mode === 'npm') {
    const response = await fetch('https://registry.npmjs.org/@brinkhagen%2fagentfast/'+version,
      {signal:AbortSignal.timeout(15000),redirect:'error'});
    registryStatus = response.status;
    if (registryStatus === 404) assert.ok((await response.json()).error, 'unexpected registry response');
  }
  const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
  verifyDistribution({ mode, sha, version, main, tag, release, digest, registryStatus });
  appendFileSync(output,'sha='+sha+'\ndigest='+digest+'\nexisting_tag='+Boolean(tag)+'\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await verifyRelease();
