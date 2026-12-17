import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Answer, TestResult, TestSession } from '../lib/types'

interface TestRunState {
  session: TestSession | null
  answers: Record<number, Answer>
  marked: Record<number, boolean>
  visited: Record<number, boolean>
  coding: Record<number, { language: string; code: string }>
  sectionIdx: number
  questionIdx: number
  startedAt: number
  sectionStartedAt: number
  lastResult: TestResult | null
  begin: (s: TestSession) => void
  set: (p: Partial<TestRunState>) => void
  clear: () => void
}

const empty = { session: null, answers: {}, marked: {}, visited: {}, coding: {}, sectionIdx: 0, questionIdx: 0, startedAt: 0, sectionStartedAt: 0 }

/** The in-progress test lives in sessionStorage, so a refresh resumes it (timer included). */
export const useTestRun = create<TestRunState>()(
  persist(
    (set) => ({
      ...empty,
      lastResult: null,
      begin: (s) => set({ ...empty, session: s, startedAt: Date.now(), sectionStartedAt: Date.now() }),
      set: (p) => set(p),
      clear: () => set({ ...empty }),
    }),
    { name: 'nqt-test-run', storage: createJSONStorage(() => sessionStorage) },
  ),
)
