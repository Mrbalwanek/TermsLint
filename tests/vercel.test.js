import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { access, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import vercelHandler from '../api/[...path].js';

const execFileAsync = promisify(execFile);
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function withVercelHandler(fn) {
  const server = http.createServer(vercelHandler);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections?.();
    });
  }
}

test('Vercel catch-all handler preserves API routes and rejects malformed JSON', async () => {
  await withVercelHandler(async (baseUrl) => {
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    const healthBody = await health.json();
    assert.equal(healthBody.ok, true);
    assert.equal(typeof healthBody.firecrawlConfigured, 'boolean');

    const invalid = await fetch(`${baseUrl}/api/fetch-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).ok, false);

    const privateUrl = await fetch(`${baseUrl}/api/fetch-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1/admin' }),
    });
    assert.equal(privateUrl.status, 400);
    assert.equal((await privateUrl.json()).ok, false);
  });
});

test('Vercel build preserves browser modules, rules, and static configuration', async () => {
  await execFileAsync(process.execPath, ['scripts/build-vercel.js'], { cwd: ROOT_DIR });

  for (const relativePath of [
    'public/index.html',
    'public/app.js',
    'public/dashboard.js',
    'src/engine.js',
    'src/web.js',
    'src/scholarshipEngine.js',
    'rules/pl.json',
  ]) {
    await access(path.join(ROOT_DIR, 'dist', relativePath));
  }

  const config = JSON.parse(await readFile(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
  assert.equal(config.outputDirectory, 'dist');
  assert.equal(config.buildCommand, 'npm run build:vercel');
  assert.deepEqual(config.redirects, [
    { source: '/', destination: '/public/index.html', statusCode: 302 },
  ]);
});