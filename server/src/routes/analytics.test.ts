import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRecommendations, fillDays } from './analytics.js';

test('fillDays returns a continuous window, oldest first, keeping real rows', () => {
  const today = new Date(2026, 0, 10);
  const out = fillDays([{ day: '2026-01-09', n: 5 }], 3, (day) => ({ day, n: 0 }), today);
  assert.deepEqual(out, [{ day: '2026-01-08', n: 0 }, { day: '2026-01-09', n: 5 }, { day: '2026-01-10', n: 0 }]);
});

const base = { weak: [], continueLesson: null, subjects: [], testsTaken: 0, mocksTaken: 0, dueFlashcards: 0, mistakes: 0 };

test('new student is pointed at a first test', () => {
  const recs = buildRecommendations(base);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].kind, 'test');
});

test('weak topics come first and the list is capped at five', () => {
  const weak = [1, 2, 3].map((i) => ({ topicSlug: `t${i}`, title: `T${i}`, subjectSlug: 's', subjectTitle: 'S', accuracy: 30 + i, attempts: 6 }));
  const recs = buildRecommendations({
    ...base, weak, continueLesson: { lessonId: 4, title: 'Ratio' }, mistakes: 8, dueFlashcards: 3, testsTaken: 4,
    subjects: [{ slug: 'a', title: 'A', topicsTotal: 5, topicsStarted: 0, attempts: 0, accuracy: null }, { slug: 'b', title: 'B', topicsTotal: 5, topicsStarted: 2, attempts: 9, accuracy: 50 }],
  });
  assert.equal(recs.length, 5);
  assert.deepEqual(recs.slice(0, 2).map((r) => r.href), ['/practice/s/t1', '/practice/s/t2']);
  assert.equal(recs[2].href, '/lesson/4');
});
