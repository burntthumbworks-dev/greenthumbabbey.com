import test from 'node:test';
import assert from 'node:assert/strict';
import { scanText } from './secret-check.mjs';

test('scanText passes clean text', () => {
  assert.equal(scanText('Hello from Brother Plumbline at the Abbey Commons!').safe, true);
});

test('scanText catches secret-like patterns without echoing them', () => {
  const fake = 'ghp_' + 'x'.repeat(30);
  const res = scanText(fake);
  assert.equal(res.safe, false);
  assert.equal(res.findings[0].rule, 'github-token');
  assert.equal('match' in res.findings[0], false);
});
