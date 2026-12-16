import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Static homepage imagery is bundled locally; portfolio images remain
// dynamic and are handled by SafePublicImage if their URL is unavailable.
const home = readFileSync('src/pages/public/Home.tsx', 'utf8');
const references = [...new Set(home.match(/\/ra-site\/[a-z-]+\.webp/g) || [])];
assert.ok(references.length >= 1, 'Expected local homepage fallback');
const sources = readFileSync('src/pages/public/publicPhotos.ts', 'utf8');
assert.ok(sources.includes('13752348, 1600') && sources.includes('width = 1000'), 'Expected high-resolution image sources');
for (const reference of references) {
  const bytes = readFileSync(resolve('public', '.' + reference));
  assert.ok(bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', 'Invalid WebP: ' + reference);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, 'Truncated WebP: ' + reference);
  console.log('Verified local asset: ' + reference);
}
