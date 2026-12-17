import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { extname, join } from 'node:path';
import { loadAliases } from './aliases.js';
import { loadWorkspaces } from './workspaces.js';
import { extractAstroScripts } from './astro.js';

import { importSpecifiers } from './imports.js';
import { relativeTarget } from './resolution.js';

const IGNORE_DIRS = new Set(['.git','node_modules','.next','.nuxt','.turbo','.cache','dist','build','coverage','.output','vendor','.venv','tmp','temp','out']);

const SCRIPT_EXTS = new Set(['.js','.jsx','.ts','.tsx','.mjs','.cjs','.mts','.cts','.astro']);
const TEST_PATTERN = /(?:^|\/)(?:__tests__\/.*|.*\.(?:test|spec))\.(?:[cm]?[jt]sx?)$/i;
const DOC_PATTERN = /\.(?:md|txt|rst|adoc|svg|png|jpe?g|gif|webp)$/i;
const CONFIG_PATTERN = /(?:^|\/)(?:package(?:-lock)?\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|yarn\.lock|bun\.lockb?|bun\.lock|(?:vitest|jest|playwright|vite|next|webpack|tsup|babel|eslint|prettier)\.config\.[^/]+|tsconfig[^/]*\.json|\.env(?:\..*)?|Dockerfile|docker-compose[^/]*|\.github\/workflows\/.*)$/i;
const MIGRATION_PATTERN = /(?:^|\/)(?:prisma\/migrations\/|migrations\/|schema\.prisma$|.*migration.*\.(?:ts|js|sql)$)/i;
const AUTH_PATTERN = /(?:^|\/)(?:auth|authentication|authorization|acl|permissions?|rbac|jwt|sessions?|guards?|crypto|security)(?:\/|\.|-)/i;
const PAYMENT_PATTERN = /(?:^|\/)(?:payments?|billing|checkout|refunds?|invoices?|payouts?|stripe|mollie)(?:\/|\.|-)/i;
const SHARED_PATTERN = /(?:^|\/)(?:packages?\/(?:shared|core|common)|libs?\/(?:shared|core)|types?\/|utils?\/)/i;
export const LIMITS = Object.freeze({
  files: 12000, directories: 24000, bytes: 64 * 1024 * 1024, edges: 100000,
  scriptBytes: 512 * 1024, diagnostics: 20, milliseconds: 15000
});

export const isTest = path => TEST_PATTERN.test(path);
export const isDocs = path => DOC_PATTERN.test(path);
export const isScript = path => SCRIPT_EXTS.has(extname(path));

export function discover(root, { limits = LIMITS, readDirectory = readdirSync, start = performance.now() } = {}) {
  const files = [], stack = [''], diagnostics = [];
  let directories = 0;
  while (stack.length) {
    if (++directories > limits.directories || performance.now() - start > limits.milliseconds)
      return { files, diagnostics, truncated: true };
    const dir = stack.pop();
    let entries;
    try { entries = readDirectory(join(root, dir), { withFileTypes: true }); }
    catch {
      if (diagnostics.length < limits.diagnostics) diagnostics.push({ path: dir || '.', reason: 'unreadable directory' });
      continue;
    }
    for (const entry of entries) {
      const rel = dir ? dir + '/' + entry.name : entry.name;
      if (entry.isSymbolicLink()) {
        if (diagnostics.length < limits.diagnostics) diagnostics.push({ path: rel, reason: 'symlink skipped' });
      } else if (entry.isDirectory()) {
        if (!IGNORE_DIRS.has(entry.name)) stack.push(rel);
      } else if (entry.isFile()) {
        files.push(rel);
        if (files.length > limits.files) return { files, diagnostics, truncated: true };
      }
    }
  }
  return { files: files.sort(), diagnostics, truncated: false };
}

export function dependencyGraph(root, files, { limits = LIMITS, start = performance.now(), gaps = [] } = {}) {
  const lookup = new Set(files), dependents = new Map(), imports = new Map();
  const ambiguous = [];
  let count = 0, bytes = 0, edges = 0, truncated = false;
  function warn(path, reason) {
    count++;
    if (ambiguous.length < limits.diagnostics) ambiguous.push({ path, reason: reason.slice(0, 256) });
  }
  const aliases = loadAliases(root);
  const workspaces = loadWorkspaces(root, files);
  for (const item of [...gaps, ...aliases.diagnostics, ...workspaces.diagnostics]) warn(item.path, item.reason);
  scan: for (const file of files) {
    if (file.includes('/') && /\/(?:tsconfig|jsconfig)\.json$/i.test(file))
      warn(file, 'nested module resolution settings are unsupported');
    if (!isScript(file)) continue;
    if (!isTest(file) && /(?:^|\/)tests?\//i.test(file)) warn(file, 'unconfirmed test or helper in test directory');
    let content;
    try {
      const full = join(root, file);
      const stat = lstatSync(full);
      if (!stat.isFile() || stat.size > limits.scriptBytes) {
        warn(file, 'file too large or not a regular file');
        continue;
      }
      bytes += stat.size;
      if (bytes > limits.bytes || performance.now() - start > limits.milliseconds) {
        truncated = true;
        break;
      }
      content = readFileSync(full, 'utf8');
    } catch { warn(file, 'unreadable source file'); continue; }
    if (file.endsWith('.astro')) {
      const extracted = extractAstroScripts(content);
      for (const reason of extracted.diagnostics) warn(file, reason);
      content = extracted.source;
    }
    for (const spec of importSpecifiers(content, reason => warn(file, reason))) {
      if (++edges > limits.edges || performance.now() - start > limits.milliseconds) {
        truncated = true;
        break scan;
      }
      let target;
      if (spec.startsWith('.')) {
        target = relativeTarget(file, spec, lookup);
        if (!target) warn(file, 'unresolved or ambiguous local import: ' + spec);
      } else if (spec.startsWith('/') || spec.startsWith('file:')) {
        warn(file, 'absolute module path');
      } else {
        const workspace = workspaces.resolve(spec);
        const alias = aliases.resolve(spec, lookup);
        if (workspace.kind !== 'external' && alias.kind === 'resolved')
          warn(file, 'workspace and alias overlap: ' + spec);
        const result = workspace.kind === 'external' ? alias : workspace;
        if (result.kind === 'resolved') target = result.path;
        if (result.kind === 'unknown') warn(file, result.reason);
      }
      if (!target) continue;
      if (!dependents.has(target)) dependents.set(target, new Set());
      if (!imports.has(file)) imports.set(file, new Set());
      dependents.get(target).add(file);
      imports.get(file).add(target);
    }
  }
  return { dependents, imports, tests: files.filter(isTest), ambiguous, count, truncated };
}

// Two linear traversals. First collect every affected test, then find one shortest
// witness per change without repeating a graph walk for each changed module.
function impact(paths, graph) {
  const queue = [...paths], seen = new Set(paths), selected = [];
  const tests = new Set(graph.tests);
  for (let i = 0; i < queue.length; i++) {
    const file = queue[i];
    if (tests.has(file)) selected.push(file);
    for (const consumer of graph.dependents.get(file) || []) {
      if (!seen.has(consumer)) { seen.add(consumer); queue.push(consumer); }
    }
  }
  const next = new Map(), reverse = [...selected];
  for (let i = 0; i < reverse.length; i++) {
    const file = reverse[i];
    for (const source of graph.imports.get(file) || []) {
      if (seen.has(source) && !tests.has(source) && !next.has(source)) {
        next.set(source, file);
        reverse.push(source);
      }
    }
  }
  const evidence = [];
  for (const path of paths) {
    if (!isScript(path)) continue;
    const route = [path];
    while (next.has(route.at(-1)) && route.length < 64) route.push(next.get(route.at(-1)));
    evidence.push({ path, route, matched: tests.has(route.at(-1)) });
  }
  return { affectedTests: selected.sort(), evidence };
}

const severityRank={low:1,medium:2,high:3,critical:4};
const flag=(path,severity,code,description)=>({path,severity,code,description});

export function classify(path){
  if(MIGRATION_PATTERN.test(path)||/\.sql$/i.test(path))
    return flag(path,'critical','SCHEMA_CHANGE','Database schema or migration may require integration and migration checks.');
  if(AUTH_PATTERN.test(path))
    return flag(path,'critical','AUTH_CHANGE','Authentication, authorization or security-sensitive code changed.');
  if(PAYMENT_PATTERN.test(path))
    return flag(path,'critical','PAYMENT_CHANGE','Payment, checkout or billing code changed.');
  if(CONFIG_PATTERN.test(path))
    return flag(path,'high','CONFIG_CHANGE','Build, dependency, CI or runtime configuration changed.');
  if(SHARED_PATTERN.test(path)&&!isDocs(path))
    return flag(path,'high','SHARED_CODE','Shared modules may affect multiple consumers.');
  if(isDocs(path))return flag(path,'low','DOCUMENTATION','Documentation or static asset changed.');
  if(isTest(path))return flag(path,'low','TEST_CHANGE','Test file changed.');
  if(isScript(path))return flag(path,'medium','SOURCE_CHANGE','Application source file changed.');
  return flag(path,'high','UNCLASSIFIED_CHANGE','Unknown file type; test impact cannot be inferred safely.');
}

export function decide({ changes, risks, docsOnly, truncated, uncertain, unmatched, affectedTests }) {
  const full = reason => ({ mode: 'full', reason, confidence: 'heuristic' });
  if (!changes.length) return { mode: 'none', reason: 'NO_CHANGES', confidence: 'high' };
  if (risks.length) return full('HIGH_RISK_CHANGE');
  if (changes.some(c => c.partial || !['modified', 'added', 'untracked'].includes(c.status)))
    return full('STRUCTURAL_CHANGE');
  if (truncated) return full('SCAN_LIMIT_REACHED');
  if (docsOnly) return { mode: 'none', reason: 'DOCUMENTATION_ONLY', confidence: 'high' };
  if (uncertain) return full('INCOMPLETE_DEPENDENCY_GRAPH');
  if (unmatched || !affectedTests.length) return full('NO_MATCHING_TESTS');
  return { mode: 'targeted', reason: 'AFFECTED_TESTS_FOUND', confidence: 'heuristic' };
}

export function selectPlan(root, base, changes, options = {}) {
  const limits = options.limits || LIMITS;
  const start = options.start ?? performance.now();
  const discovery = options.discovery ?? discover(root, { ...options, start });
  const paths = new Set(changes.flatMap(c => c.previousPath ? [c.previousPath, c.path] : [c.path]));
  const flags = [...paths].map(classify);
  const risks = flags.filter(f => severityRank[f.severity] >= severityRank.high);
  const severity = flags.reduce((max, f) => severityRank[f.severity] > severityRank[max] ? f.severity : max, 'low');
  const docsOnly = flags.every(f => f.code === 'DOCUMENTATION');
  const gaps = [...discovery.diagnostics];
  const needed = !docsOnly && !discovery.truncated;
  if (needed && options.tracked) {
    const inventory = new Set(discovery.files);
    for (const file of options.tracked()) {
      if (isScript(file) && !inventory.has(file)) {
        gaps.push({ path: file, reason: 'tracked script outside scan' });
        if (gaps.length >= limits.diagnostics) break;
      }
    }
  }
  const graph = needed ? dependencyGraph(root, discovery.files, { limits, start, gaps })
    : { tests: discovery.files.filter(isTest), ambiguous: gaps, count: gaps.length };
  const { affectedTests, evidence } = needed ? impact(paths, graph) : { affectedTests: [], evidence: [] };
  const missing = evidence.filter(item => !item.matched);
  const truncated = Boolean(discovery.truncated || graph.truncated);
  const decision = decide({ changes, risks, docsOnly, truncated, uncertain: graph.count > 0,
    unmatched: missing.length > 0, affectedTests });
  const notes = [];
  if (graph.count) notes.push(graph.count + ' imports/files could not be resolved reliably.');
  if (truncated) notes.push('Analysis stopped at a scan limit. Results may be incomplete.');
  if (changes.some(c => c.partial)) notes.push('Index and working tree both changed for the same path.');
  if (missing.length) notes.push('Some changed scripts have no verified route to a test.');
  notes.push('Static analysis cannot prove test completeness. Always run full required checks before merging or releasing.');
  const diagnostics = [...graph.ambiguous];
  for (const { path } of missing) {
    if (diagnostics.length >= limits.diagnostics) break;
    diagnostics.push({ path, reason: 'no verified path to a test' });
  }
  return {
    schemaVersion: 1, tool: 'agentfast', base, repository: root,
    summary: { changed: changes.length, scannedFiles: discovery.files.length, totalTests: graph.tests.length,
      affectedTests: affectedTests.length, severity, graphScanned: needed, scanTruncated: truncated },
    decision, changes, risks, affectedTests, evidence, diagnostics, notes
  };
}
