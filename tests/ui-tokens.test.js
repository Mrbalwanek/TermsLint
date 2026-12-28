import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('UI keeps raw color values out of styles.css and index.html', () => {
  const styles = read('../public/styles.css');
  const html = read('../public/index.html');
  const rawColorRegex = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi;

  assert.deepEqual(styles.match(rawColorRegex) || [], []);
  assert.deepEqual(html.match(rawColorRegex) || [], []);
});

test('UI uses safe text rendering and the shared rule engine', () => {
  const app = read('../public/app.js');

  assert.ok(app.includes('textContent'));
  assert.equal(app.includes('innerHTML'), false);
  assert.ok(app.includes("from '../src/engine.js'"));
  assert.ok(app.includes("fetch('../rules/pl.json')"));
});