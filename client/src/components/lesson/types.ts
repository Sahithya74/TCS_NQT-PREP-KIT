/** Mirrors server/src/lib/lessonSchema.ts. `at` = narration segment index at which an element appears. */
export type Tone = 'primary' | 'accent' | 'success' | 'danger' | 'warning'
type At = { at?: number }

export type Visual =
  | { kind: 'percentGrid'; values: number[]; label?: string }
  | { kind: 'bars'; unit?: string; items: ({ label: string; value: number; tone?: Tone } & At)[] }
  | { kind: 'ratio'; parts: ({ label: string; value: number; tone?: Tone } & At)[]; caption?: string }
  | { kind: 'sequence'; items: (string | number)[]; diffs?: ({ text: string } & At)[]; revealLastAt?: number }
  | {
      kind: 'tree'
      nodes: ({ id: string; label: string; x: number; y: number; gender?: 'm' | 'f' | 'u'; highlight?: number } & At)[]
      edges: ({ from: string; to: string; type: 'marriage' | 'child' | 'sibling' } & At)[]
    }
  | { kind: 'circles'; circles: ({ label: string; cx: number; cy: number; r: number; tone?: Tone } & At)[]; note?: string }
  | { kind: 'growth'; curves: ({ fn: '1' | 'logn' | 'n' | 'nlogn' | 'n2' } & At)[] }
  | { kind: 'timeline'; marks: ({ label: string; sub?: string; pos: number; tone?: Tone } & At)[] }

export interface Frame {
  line?: number
  vars?: Record<string, string | number | boolean>
  output?: string[]
  array?: { name: string; values: (string | number)[]; active?: number[]; done?: number[] }
  stack?: { label: string; items: string[]; mode?: 'stack' | 'queue' }
  note?: string
}

interface Base { narration: string[]; audio?: string[] }
type Item = { text: string } & At

export type Scene = Base & (
  | { type: 'explain'; heading: string; big?: string; points?: Item[]; mood?: 'happy' | 'thinking' | 'excited'; visual?: Visual }
  | { type: 'formula'; heading: string; lines: (Item & { emphasis?: boolean })[]; visual?: Visual; note?: string }
  | { type: 'example'; heading: string; problem: string; steps: Item[]; answer: Item; visual?: Visual }
  | { type: 'code'; heading: string; language: 'c' | 'cpp' | 'java' | 'python' | 'pseudo'; code: string[]; frames: Frame[] }
  | { type: 'visual'; heading: string; visual: Visual; points?: Item[] }
  | { type: 'checkpoint'; question: string; options: string[]; answer: number; explanation: string }
)

export interface Lesson {
  id: number; title: string; summary: string; durationSec: number; videoUrl: string | null
  topicSlug: string; topicTitle: string; subjectSlug: string; scenes: Scene[]
}

export const shown = (at: number | undefined, step: number) => (at ?? 0) <= step
export const toneVar = (t?: Tone) => `var(--${t ?? 'primary'})`
