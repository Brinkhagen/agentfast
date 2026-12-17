import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

export class GitError extends Error { constructor(message) { super(message); this.name = 'GitError'; } }

export function git(args, cwd) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', shell: false, timeout: 20000, maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  if (result.error) throw new GitError(`Failed to run git: ${result.error.message}`);
  if (result.status !== 0) throw new GitError((result.stderr || result.stdout || '').trim() || `git exited with status ${result.status}`);
  return result.stdout;
}

export function repositoryRoot(cwd = process.cwd()) {
  return resolve(git(['rev-parse', '--show-toplevel'], cwd).replace(/\r?\n$/, ''));
}

export function parseNameStatusZ(data) {
  const tokens = data.split('\0');
  const changes = [];
  let cursor = 0;
  while (cursor < tokens.length && tokens[cursor] !== '') {
    const status = tokens[cursor++];
    const code = status[0];
    if (!/^[A-Z?]$/.test(code)) throw new GitError(`Unexpected git status: ${status}`);
    if (code === 'R' || code === 'C') {
      const previousPath = tokens[cursor++];
      const path = tokens[cursor++];
      if (previousPath === undefined || path === undefined) throw new GitError('Malformed git rename/copy output');
      changes.push({ status: code === 'R' ? 'renamed' : 'copied', path: checkedPath(path), previousPath: checkedPath(previousPath) });
    } else {
      const path = tokens[cursor++];
      if (path === undefined) throw new GitError('Malformed git change output');
      const name = ({ A:'added', M:'modified', D:'deleted', T:'type-changed', U:'unmerged' })[code] || 'changed';
      changes.push({ status:name, path:checkedPath(path) });
    }
  }
  return changes;
}

// Porcelain v2 keeps both index and worktree columns in one snapshot. With -z
// paths are literal and a rename's old name follows the new name.
export function parseStatus(data) {
  const records = data.split('\0'), changes = [];
  if (!records[0].startsWith('# branch.oid ') || records[0].endsWith('(initial)'))
    throw new GitError('A Git commit is required for analysis.');
  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    if (!row || row.startsWith('# ')) continue;
    if (row.startsWith('? ')) {
      changes.push({ status: 'untracked', path: checkedPath(row.slice(2)) });
      continue;
    }
    const fields = { '1': 8, '2': 9, u: 10 }[row[0]];
    if (!fields) throw new GitError('Unexpected Git status record');
    let offset = 0;
    for (let j = 0; j < fields; j++) {
      offset = row.indexOf(' ', offset) + 1;
      if (!offset) throw new GitError('Incomplete Git status record');
    }
    const path = checkedPath(row.slice(offset));
    const [index, worktree] = row.slice(2, 4);
    const code = index === '.' ? worktree : index;
    const status = row[0] === 'u' ? 'unmerged' :
      ({ A:'added', M:'modified', D:'deleted', T:'type-changed', R:'renamed', C:'copied' })[code] || 'changed';
    const change = { path, status };
    if (row[0] === '2') change.previousPath = checkedPath(records[++i]);
    if (index !== '.' && worktree !== '.') change.partial = true;
    changes.push(change);
  }
  return changes;
}

function checkedPath(path) {
  if (!path || path.includes('\\') || path.includes('\ufffd') || /^(?:\/|[a-z]:)|(?:^|\/)\.\.?(?:\/|$)/i.test(path))
    throw new GitError('Unsupported Git path');
  return path;
}

export function listChanges(root, base = 'HEAD') {
  if (!base || base.startsWith('-') || base.includes('..')) throw new GitError('Expected one branch, tag or commit.');
  const local = parseStatus(git(['--no-optional-locks', 'status', '--porcelain=v2', '--branch',
    '-z', '--no-ahead-behind', '--untracked-files=all', '--find-renames', '--ignore-submodules=none'], root));
  const committed = base === 'HEAD' ? [] : parseNameStatusZ(git(['diff', '--name-status', '-z',
    '--no-ext-diff', '--no-textconv', '--find-renames', base, 'HEAD', '--'], root));
  const byPath = new Map();
  for (const change of [...committed, ...local]) {
    const prior = byPath.get(change.path);
    if (!prior) byPath.set(change.path, change);
    else {
      prior.partial = true;
      if (change.previousPath && prior.previousPath !== change.previousPath)
        byPath.set(change.previousPath, { path: change.previousPath, status: 'renamed', partial: true });
    }
  }
  return [...byPath.values()].sort((a,b) => a.path.localeCompare(b.path));
}
