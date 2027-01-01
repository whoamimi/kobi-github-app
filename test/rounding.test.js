import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiPercent, aiSpan, percent, span } from '../src/badge.js';
import { pullCheck } from '../src/webhooks.js';

test('human and AI percentages always add up to 100', () => {
  for (let i = 0; i <= 1000; i++) {
    assert.equal(parseInt(percent(i / 1000)) + parseInt(aiPercent(i / 1000)), 100);
  }
  const counts = { human: 1, assisted: 3, ai: 0, unknown: 0, automation: 0 };
  assert.equal(pullCheck({ humanShareRange: { low: 0.625, high: 0.625 }, counts, boundary: null }).output.title, 'Human 63% · AI 37% (declared)');
  const range = { low: 0.5, high: 0.625 };
  assert.deepEqual([span(range), aiSpan(range)], ['50-63%', '37-50%']);
});
