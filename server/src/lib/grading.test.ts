import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayAnswer, isCorrect, seededShuffle } from './grading.js';
import { computeStreak } from '../routes/me.js';

test('mcq compares option index', () => {
  assert.equal(isCorrect('mcq', '1', ['a', 'b'], 1), true);
  assert.equal(isCorrect('mcq', '1', ['a', 'b'], '0'), false);
});

test('numeric tolerates formatting and tiny float error', () => {
  assert.equal(isCorrect('numeric', '450', [], '₹450'), true);
  assert.equal(isCorrect('numeric', '12.5', [], '12.50'), true);
  assert.equal(isCorrect('numeric', '0.3333', [], 0.33333), true);
  assert.equal(isCorrect('numeric', '450', [], '451'), false);
  assert.equal(isCorrect('numeric', '450', [], 'abc'), false);
});

test('fill accepts alternatives, case and spacing insensitive', () => {
  assert.equal(isCorrect('fill', 'an||An', [], '  AN '), true);
  assert.equal(isCorrect('output', '1 2 3', [], '1  2 3'), true);
  assert.equal(isCorrect('fill', 'an', [], 'a'), false);
  assert.equal(isCorrect('fill', 'an', [], 5), false);
});

test('match requires every pair in left order', () => {
  const opts = ['1/2 => 50%', '1/4 => 25%', '1/5 => 20%'];
  assert.equal(isCorrect('match', 'pairs', opts, ['50%', '25%', '20%']), true);
  assert.equal(isCorrect('match', 'pairs', opts, ['25%', '50%', '20%']), false);
  assert.equal(isCorrect('match', 'pairs', opts, ['50%', '25%']), false);
  assert.equal(displayAnswer('match', 'pairs', opts), '1/2 → 50%; 1/4 → 25%; 1/5 → 20%');
});

test('seededShuffle is deterministic and a permutation', () => {
  const a = seededShuffle([1, 2, 3, 4, 5], 7);
  assert.deepEqual(a, seededShuffle([1, 2, 3, 4, 5], 7));
  assert.deepEqual([...a].sort(), [1, 2, 3, 4, 5]);
});

test('streak counts consecutive days ending today or yesterday', () => {
  const today = new Date(2026, 11, 17);
  assert.equal(computeStreak(['2026-12-17', '2026-12-16', '2026-12-15', '2026-12-13'], today), 3);
  assert.equal(computeStreak(['2026-12-16', '2026-12-15'], today), 2);
  assert.equal(computeStreak(['2026-12-14'], today), 0);
  assert.equal(computeStreak([], today), 0);
});
