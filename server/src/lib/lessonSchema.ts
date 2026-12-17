import { z } from 'zod';

/**
 * Lesson content schema. A lesson is 4–8 short scenes. Each scene's narration is
 * a list of segments: one segment = one spoken sentence or two = one caption =
 * one visual step. Elements with `at: n` appear when segment n starts.
 */
const at = z.number().int().min(0).optional();
const tone = z.enum(['primary', 'accent', 'success', 'danger', 'warning']).optional();

export const visualSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('percentGrid'), values: z.array(z.number().min(0).max(100)).min(1), label: z.string().optional() }),
  z.object({ kind: z.literal('bars'), unit: z.string().optional(), items: z.array(z.object({ label: z.string(), value: z.number(), tone, at })).min(1) }),
  z.object({ kind: z.literal('ratio'), parts: z.array(z.object({ label: z.string(), value: z.number().int().min(1).max(20), tone, at })).min(2), caption: z.string().optional() }),
  z.object({ kind: z.literal('sequence'), items: z.array(z.union([z.string(), z.number()])).min(2), diffs: z.array(z.object({ text: z.string(), at })).optional(), revealLastAt: at }),
  z.object({
    kind: z.literal('tree'),
    nodes: z.array(z.object({ id: z.string(), label: z.string(), x: z.number(), y: z.number(), gender: z.enum(['m', 'f', 'u']).optional(), at, highlight: at })),
    edges: z.array(z.object({ from: z.string(), to: z.string(), type: z.enum(['marriage', 'child', 'sibling']), at })),
  }),
  z.object({ kind: z.literal('circles'), circles: z.array(z.object({ label: z.string(), cx: z.number(), cy: z.number(), r: z.number(), tone, at })).min(1), note: z.string().optional() }),
  z.object({ kind: z.literal('growth'), curves: z.array(z.object({ fn: z.enum(['1', 'logn', 'n', 'nlogn', 'n2']), at })).min(1) }),
  z.object({ kind: z.literal('timeline'), marks: z.array(z.object({ label: z.string(), sub: z.string().optional(), pos: z.number().min(0).max(1), tone, at })).min(1) }),
]);

const frame = z.object({
  line: z.number().int().min(1).optional(),
  vars: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  output: z.array(z.string()).optional(),
  array: z.object({ name: z.string(), values: z.array(z.union([z.string(), z.number()])), active: z.array(z.number()).optional(), done: z.array(z.number()).optional() }).optional(),
  stack: z.object({ label: z.string(), items: z.array(z.string()), mode: z.enum(['stack', 'queue']).default('stack') }).optional(),
  note: z.string().optional(),
});

const base = {
  // Segments are stored joined by newlines, so a segment itself must be a single line.
  narration: z.array(z.string().min(1).max(400).regex(/^[^\r\n]+$/, 'must be a single line')).min(1).max(8),
  audio: z.array(z.string().url()).optional(),
};

export const sceneSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('explain'), heading: z.string(), big: z.string().optional(), points: z.array(z.object({ text: z.string(), at })).optional(), mood: z.enum(['happy', 'thinking', 'excited']).optional(), visual: visualSchema.optional() }),
  z.object({ ...base, type: z.literal('formula'), heading: z.string(), lines: z.array(z.object({ text: z.string(), at, emphasis: z.boolean().optional() })).min(1), visual: visualSchema.optional(), note: z.string().optional() }),
  z.object({ ...base, type: z.literal('example'), heading: z.string(), problem: z.string(), steps: z.array(z.object({ text: z.string(), at })).min(1), answer: z.object({ text: z.string(), at }), visual: visualSchema.optional() }),
  z.object({ ...base, type: z.literal('code'), heading: z.string(), language: z.enum(['c', 'cpp', 'java', 'python', 'pseudo']), code: z.array(z.string()).min(1), frames: z.array(frame).min(1) }),
  z.object({ ...base, type: z.literal('visual'), heading: z.string(), visual: visualSchema, points: z.array(z.object({ text: z.string(), at })).optional() }),
  z.object({ ...base, type: z.literal('checkpoint'), question: z.string(), options: z.array(z.string()).min(2).max(5), answer: z.number().int().min(0), explanation: z.string() }),
]);

export const lessonSchema = z.object({
  subject: z.string(),
  topic: z.string(),
  title: z.string().min(3).max(150),
  summary: z.string().max(300),
  durationSec: z.number().int().min(30).max(900).optional(),
  videoUrl: z.string().url().optional(),
  scenes: z.array(sceneSchema).min(2).max(10),
});

export type Lesson = z.infer<typeof lessonSchema>;
export type Scene = z.infer<typeof sceneSchema>;
