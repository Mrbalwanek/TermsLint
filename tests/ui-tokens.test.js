import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('styles.css and index.html contain no hardcoded colors outside tokens.css', () => {
  const styles = fs.readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const rawColorRegex = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi;

  assert.deepEqual(styles.match(rawColorRegex) || [], []);
  assert.deepEqual(html.match(rawColorRegex) || [], []);
});