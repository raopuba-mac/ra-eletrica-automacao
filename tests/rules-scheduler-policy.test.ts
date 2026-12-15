import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('candidate rules disable legacy scheduler client privilege', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /function isScheduler\(\)\s*\{\s*\/\/[^\n]*\n\s*return false;\s*\}/);
  assert.doesNotMatch(rules, /scheduler@ra-eletrica\.com/);
});

test('candidate services catalog requires owner-scoped reads', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const services = rules.split('match /services/{serviceId} {')[1].split('match /site_settings/')[0];
  assert.match(services, /allow get: if isValidId\(serviceId\) && isOwner\(existing\(\).userId\);/);
  assert.match(services, /allow list: if isSignedIn\(\) && resource.data.userId == request.auth.uid;/);
  assert.doesNotMatch(services, /allow read:|allow list: if true/);
});
