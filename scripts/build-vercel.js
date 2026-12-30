import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

// Vercel serves only the output directory as static files. Publish the UI at
// the output root so / works without a redirect, and keep /public/... as a
// compatibility path for existing bookmarks and tests.
await rm(OUTPUT_DIR, { recursive: true, force: true });
await mkdir(OUTPUT_DIR, { recursive: true });

for (const directory of ['src', 'rules']) {
  await cp(path.join(ROOT_DIR, directory), path.join(OUTPUT_DIR, directory), {
    recursive: true,
  });
}

await cp(PUBLIC_DIR, path.join(OUTPUT_DIR, 'public'), { recursive: true });
await cp(PUBLIC_DIR, OUTPUT_DIR, { recursive: true });