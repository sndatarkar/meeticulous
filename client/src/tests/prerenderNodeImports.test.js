// scripts/prerender.mjs runs under plain Node after `vite build`, and imports a
// few src/ modules directly. Node ESM needs file extensions on relative imports;
// Vite (and so every other test here) does not. An extensionless import in one
// of these modules builds fine and then kills the production deploy at the
// prerender step (seen 2026-12-08: featureData.js → '../../utils/themeUtils').
// This loads each module the way prerender does: in a real Node process.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const root = path.resolve(__dirname, '../..');
const script = readFileSync(path.join(root, 'scripts/prerender.mjs'), 'utf8');
const srcImports = [...script.matchAll(/from '\.\.\/(src\/[^']+)'/g)].map((m) => m[1]);

describe('prerender src imports load under plain Node', () => {
  it('finds the modules prerender imports', () => {
    expect(srcImports.length).toBeGreaterThan(0);
  });

  it.each(srcImports)('%s', (rel) => {
    const code = `import(${JSON.stringify('./' + rel)}).then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); })`;
    expect(() => execFileSync(process.execPath, ['-e', code], { cwd: root, stdio: 'pipe' })).not.toThrow();
  });
});
