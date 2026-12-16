import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The six approved public photographs must remain in the repository.
const sources = readFileSync('src/pages/public/publicPhotos.ts', 'utf8');
const references = [...new Set(sources.match(/\/ra-site\/[a-z-]+\.webp/g) || [])];
assert.equal(references.length, 6, 'Expected six local approved photographs');
assert.ok(!/pexels|https?:\/\//i.test(sources), 'Approved artwork must not depend on external image hosts');
for (const reference of references) {
  const bytes = readFileSync(resolve('public', '.' + reference));
  assert.ok(bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', 'Invalid WebP: ' + reference);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, 'Truncated WebP: ' + reference);
  console.log('Verified local asset: ' + reference);
}
