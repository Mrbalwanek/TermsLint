import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createAppServer } from '../server.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('dashboard exposes offer, public URL, scholarships, and separate US college tabs', () => {
  const html = read('../public/index.html');
  for (const marker of [
    'data-module-tab="offer"',
    'data-module-tab="url"',
    'data-module-tab="scholarships"',
    'data-module-tab="college"',
    'id="public-url-form"',
    'id="scholarship-form"',
    'id="gradbuddy-form"',
    'US College Comparison (GradBuddy API)',
    'Local PLN Simulation',
  ]) {
    assert.ok(html.includes(marker), marker);
  }
  assert.ok(html.includes('Separate from Polish payroll and scholarships.'));
});

test('dashboard uses safe rendering, deterministic scholarships, and separate API routes', () => {
  const js = read('../public/dashboard.js');
  assert.ok(js.includes("from '../src/scholarshipEngine.js'"));
  assert.ok(js.includes("fetch('/api/fetch-url'"));
  assert.ok(js.includes("fetch('/api/gradbuddy-plan'"));
  assert.ok(js.includes("parsed.protocol === 'https:'"));
  assert.ok(js.includes('textContent'));
  assert.equal(js.includes('innerHTML'), false);
  for (const field of ['college', 'major', 'degree_type', 'state', 'family_income', 'parent_contribution']) {
    assert.ok(js.includes(field), field);
  }
});

test('static server serves the browser dashboard and scholarship engine', async () => {
  const server = createAppServer({ apiKey: '' });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    for (const pathname of [
      '/public/index.html',
      '/public/dashboard.js',
      '/public/dashboard.css',
      '/src/scholarshipEngine.js',
    ]) {
      const response = await fetch(`${baseUrl}${pathname}`);
      assert.equal(response.status, 200, pathname);
      assert.match(response.headers.get('content-type') || '', /text|javascript/, pathname);
      assert.ok((await response.text()).length > 0, pathname);
    }
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections?.();
    });
  }
});