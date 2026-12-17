import { realpathSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';

// Vitest can expand an 8.3 Windows temp directory or follow a macOS symlink.
// Resolve both operands and reject any result outside the temporary project.
export function filesFromVitest(root, data) {
  if (!Array.isArray(data.testResults)) throw new Error('Unexpected Vitest JSON reporter schema');
  const base = realpathSync.native(root);
  return [...new Set(data.testResults.map(test => {
    const path = relative(base, realpathSync.native(test.name));
    if (!path || isAbsolute(path) || path === '..' || path.startsWith('..' + sep))
      throw new Error('Vitest returned a file outside the fixture');
    return path.split(sep).join('/');
  }))].sort();
}
