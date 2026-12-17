import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mockTemplateSchema, questionInput } from './contentSchemas.js';

const base = { topicId: 1, difficulty: 'easy', statement: 'What is 10% of 50?', explanation: 'Ten percent is one tenth.' } as const;
const paths = (r: ReturnType<typeof questionInput.safeParse>) => (r.success ? [] : r.error.issues.map((i) => i.path.join('.')));

test('mcq answer must point at an existing option', () => {
  assert.ok(questionInput.safeParse({ ...base, type: 'mcq', options: ['4', '5'], answer: '1' }).success);
  assert.deepEqual(paths(questionInput.safeParse({ ...base, type: 'mcq', options: ['4', '5'], answer: '2' })), ['answer']);
  assert.deepEqual(paths(questionInput.safeParse({ ...base, type: 'mcq', options: ['5', '5'], answer: '0' })), ['options']);
});

test('numeric, fill and match formats are enforced', () => {
  assert.deepEqual(paths(questionInput.safeParse({ ...base, type: 'numeric', answer: 'five' })), ['answer']);
  assert.ok(questionInput.safeParse({ ...base, type: 'fill', answer: 'five||5' }).success);
  assert.deepEqual(paths(questionInput.safeParse({ ...base, type: 'fill', answer: 'five||' })), ['answer']);
  assert.ok(questionInput.safeParse({ ...base, type: 'match', options: ['a => 1', 'b => 2'], answer: 'pairs' }).success);
  assert.deepEqual(paths(questionInput.safeParse({ ...base, type: 'match', options: ['a 1', 'b => 2'], answer: 'pairs' })), ['options']);
});

test('mock template minutes must add up to the total', () => {
  const t = { title: 'Mock', durationMin: 50, sections: [
    { key: 'a', name: 'Numerical', minutes: 25, questions: 10, subjects: ['numerical-ability'] },
    { key: 'b', name: 'Coding', minutes: 20, questions: 1, type: 'coding' },
  ] };
  const r = mockTemplateSchema.safeParse(t);
  assert.equal(r.success, false);
  assert.ok(mockTemplateSchema.safeParse({ ...t, durationMin: 45 }).success);
});
