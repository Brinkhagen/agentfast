import { posix } from 'node:path';

const extensions = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mts', '.cts', '.json', '.astro'];
const substitutions = { '.js': ['.ts', '.tsx'], '.jsx': ['.tsx'], '.cjs': ['.cts'], '.mjs': ['.mts'] };

// Keep all plausible targets. Extension precedence depends on the consuming tool.
export function targets(base, lookup) {
  const found = new Set();
  const add = name => { if (lookup.has(name)) found.add(name); };
  add(base);
  const suffix = posix.extname(base);
  for (const ext of substitutions[suffix] || []) add(base.slice(0, -suffix.length) + ext);
  const index = posix.join(base, 'index');
  for (const ext of extensions) {
    add(base + ext);
    add(index + ext);
  }
  return [...found];
}

export function relativeTarget(importer, spec, lookup) {
  const base = posix.normalize(posix.join(posix.dirname(importer), spec));
  if (base.startsWith('../') || base === '..' || base.startsWith('/')) return null;
  const found = targets(base, lookup);
  return found.length === 1 ? found[0] : null;
}
