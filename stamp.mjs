// Writes the list of files and the version into src/sw.js: npm run stamp
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('./src', import.meta.url)), SKIP = ['sw.js', 'fonts/OFL.txt', 'icons/events-LICENSE.txt'];

/** The text that src/sw.js should have for the files in src/ as they are now. */
export function stamped() {
  const files = readdirSync(SRC, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => relative(SRC, join(f.parentPath, f.name)).split(sep).join('/')).filter((f) => !SKIP.includes(f)).sort();
  const code = readFileSync(join(SRC, 'sw.js'), 'utf8')
    .replace(/^const FILES = \[.*\];$/m, () => `const FILES = [${files.map((f) => `'${f === 'index.html' ? './' : f}'`).join(', ')}];`);
  const plain = code.replace(/^const VERSION = '.*';$/m, "const VERSION = '';"), hash = createHash('sha256').update(plain);
  for (const f of files) hash.update(`\n${f}\n`).update(readFileSync(join(SRC, f)));
  return plain.replace("const VERSION = '';", `const VERSION = '${hash.digest('hex').slice(0, 12)}';`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(join(SRC, 'sw.js'), stamped()); console.log('src/sw.js is up to date'); }
