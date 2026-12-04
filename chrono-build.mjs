import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const require = createRequire(import.meta.url);
const pkgPath = require.resolve('@tailwindcss/cli/package.json');
const cli = resolve(dirname(pkgPath), JSON.parse(readFileSync(pkgPath, 'utf8')).bin.tailwindcss);

mkdirSync('dist', { recursive: true });
const result = spawnSync(process.execPath, [cli, '-i', 'chrono.input.css', '-o', 'dist/chrono.css', '--minify'], {
  stdio: 'inherit'
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
for (const file of ['index.html', 'custom.html', 'checkout.html', 'chrono.js', 'chrono-data.js', 'chrono-assets']) {
  cpSync(file, 'dist/' + file, { recursive: true });
}
