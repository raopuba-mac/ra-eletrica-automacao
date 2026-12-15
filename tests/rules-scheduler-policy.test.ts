import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('candidate rules disable legacy scheduler client privilege', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /function isScheduler\(\)\s*\{\s*\/\/[^\n]*\n\s*return false;\s*\}/);
  assert.doesNotMatch(rules, /scheduler@ra-eletrica\.com/);
});
