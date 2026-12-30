import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'dist');

// Vercel serves only the output directory as static files. Preserve the
// directories used by the browser imports and rule fetches so the existing
// URLs continue to work without changing the frontend.
await rm(OUTPUT_DIR, { recursive: true, force: true });
await mkdir(OUTPUT_DIR, { recursive: true });

for (const directory of ['public', 'src', 'rules']) {
  await cp(path.join(ROOT_DIR, directory), path.join(OUTPUT_DIR, directory), {
    recursive: true,
  });
}