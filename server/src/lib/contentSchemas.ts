import { z } from 'zod';

/**
 * Validation for content edited in the admin CMS. Mirrors the stored formats
 * documented in grading.ts so a saved question can always be graded.
 */
export const questionInput = z.object({
  topicId: z.number().int().positive(),
  type: z.enum(['mcq', 'numeric', 'fill', 'match', 'output', 'logic']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  statement: z.string().trim().min(5).max(4000),
  code: z.string().max(4000).nullable().optional(),
  options: z.array(z.string().trim().min(1).max(300)).max(8).default([]),
  answer: z.string().trim().min(1).max(255),
  explanation: z.string().trim().min(5).max(4000),
}).superRefine((q, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  switch (q.type) {
    case 'mcq':
    case 'logic': {
      if (q.options.length < 2) issue('options', 'Add at least 2 options');
      const i = Number(q.answer);
      if (!Number.isInteger(i) || i < 0 || i >= q.options.length) issue('answer', 'Answer must be the index of one of the options (0 = first)');
      if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) issue('options', 'Options must be different from each other');
      break;
    }
    case 'numeric':
      if (!Number.isFinite(Number(q.answer))) issue('answer', 'Answer must be a number');
      if (q.options.length) issue('options', 'Numeric questions have no options');
      break;
    case 'fill':
    case 'output':
      if (q.answer.split('||').some((a) => !a.trim())) issue('answer', 'Separate accepted answers with || and leave none empty');
      if (q.options.length) issue('options', 'This type has no options');
      break;
    case 'match':
      if (q.options.length < 2) issue('options', 'Add at least 2 pairs');
      if (q.options.some((o) => { const i = o.indexOf('=>'); return i < 1 || !o.slice(i + 2).trim(); })) issue('options', 'Write each pair as "left => right"');
      if (q.answer !== 'pairs') issue('answer', 'For match questions the answer is the word "pairs"');
      break;
  }
});
export type QuestionInput = z.infer<typeof questionInput>;

export const notesSchema = z.object({
  intro: z.string().min(1).max(2000),
  prerequisites: z.array(z.string().max(200)).max(10).optional(),
  concept: z.string().max(4000).optional(),
  definitions: z.array(z.object({ term: z.string().max(120), meaning: z.string().max(600) })).max(20).optional(),
  formulas: z.array(z.string().max(300)).max(20).optional(),
  examples: z.array(z.object({ q: z.string().max(1000), steps: z.array(z.string().max(500)).max(10), answer: z.string().max(300) })).max(10).optional(),
  applications: z.array(z.string().max(300)).max(10).optional(),
  mistakes: z.array(z.string().max(300)).max(10).optional(),
  recap: z.array(z.string().max(300)).max(10).optional(),
}).strict();

const sectionSchema = z.object({
  key: z.string().regex(/^[a-z0-9-]{1,30}$/, 'lowercase letters, digits and dashes'),
  name: z.string().min(2).max(80),
  part: z.string().max(40).optional(),
  minutes: z.number().int().min(1).max(240),
  questions: z.number().int().min(1).max(100),
  subjects: z.array(z.string()).optional(),
  type: z.literal('coding').optional(),
});

export const mockTemplateSchema = z.object({
  title: z.string().min(3).max(150),
  durationMin: z.number().int().min(5).max(400),
  source: z.string().max(1000).optional(),
  disclaimer: z.string().max(500).optional(),
  sections: z.array(sectionSchema).min(1).max(10),
}).superRefine((t, ctx) => {
  const sum = t.sections.reduce((a, s) => a + s.minutes, 0);
  if (sum !== t.durationMin) ctx.addIssue({ code: 'custom', path: ['durationMin'], message: `Section minutes add up to ${sum}, but total duration is ${t.durationMin}` });
  const keys = t.sections.map((s) => s.key);
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: 'custom', path: ['sections'], message: 'Section keys must be unique' });
  t.sections.forEach((s, i) => {
    if (s.type !== 'coding' && !s.subjects?.length) ctx.addIssue({ code: 'custom', path: ['sections', i, 'subjects'], message: 'Pick at least one subject for a question section' });
  });
});
export type MockTemplateInput = z.infer<typeof mockTemplateSchema>;
