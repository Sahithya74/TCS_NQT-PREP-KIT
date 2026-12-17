export type Level = 'beginner' | 'intermediate' | 'advanced'

export interface Subject {
  id: number; slug: string; title: string; section: string; description: string; icon: string
  topicCount: number; completedCount: number
}

export interface TopicRow {
  id: number; slug: string; title: string; level: Level; estMinutes: number; hasNotes: boolean
  lessonId: number | null; completed: boolean; accuracy: number | null; questionCount: number
}

export interface TopicNotes {
  intro: string
  prerequisites?: string[]
  concept?: string
  definitions?: { term: string; meaning: string }[]
  formulas?: string[]
  examples?: { q: string; steps: string[]; answer: string }[]
  applications?: string[]
  mistakes?: string[]
  recap?: string[]
}

export interface TopicDetail {
  id: number; slug: string; title: string; level: Level; estMinutes: number; notes: TopicNotes | null
  subjectSlug: string; subjectTitle: string; lessonId: number | null; lessonTitle: string | null
  lessonSummary: string | null; lessonDurationSec: number | null; questionCount: number
}

export interface LessonListItem {
  id: number; title: string; summary: string; durationSec: number; topicSlug: string; topicTitle: string
  level: Level; subjectSlug: string; subjectTitle: string; completed: boolean
}

export interface Summary {
  lessonsCompleted: number; totalLessons: number; questionsAttempted: number; accuracy: number | null
  todayMinutes: number; dailyGoal: number; streak: number
  continueLearning: { lessonId: number; title: string; topicSlug: string; subjectSlug: string; subjectTitle: string; lastScene: number; totalScenes: number }[]
  weakTopics: { topicSlug: string; title: string; subjectSlug: string; subjectTitle: string; accuracy: number; attempts: number }[]
  recentTests: { id: number; label: string; score: number; total: number; createdAt: string }[]
}

export type QType = 'mcq' | 'numeric' | 'fill' | 'match' | 'output' | 'logic'
export interface Question {
  id: number; type: QType; statement: string; code: string | null; difficulty: 'easy' | 'medium' | 'hard'
  topic: string; subject: string; options?: string[]; left?: string[]; right?: string[]
}
export type Answer = string | number | string[]
export interface CheckResult { correct: boolean; correctAnswer: string; correctValue: number | null; explanation: string }

export interface CodingProblemBrief { id: number; title: string; difficulty: string; description: string; samples: { input: string; output: string; explanation?: string }[]; starter: Record<string, string> | null }
export interface TestSection { key: string; name: string; part?: string; minutes: number | null; questions: Question[]; coding: CodingProblemBrief[] }
export interface TestSession { token: string; kind: string; label: string; timing: 'overall' | 'sectional'; totalSec: number; notes: string[]; sections: TestSection[] }
export interface ReviewItem { section: string; question: Question; answer: Answer | null; answered: boolean; correct: boolean; correctAnswer: string; correctValue: number | null; explanation: string }
export interface TestResult {
  attemptId: number | null; label: string; kind: string; score: number; total: number; secondsTaken: number; createdAt?: string
  sections: { key: string; name: string; part?: string; score: number; total: number; coding: number }[]
  review: ReviewItem[]
  coding: { id: number; title: string; solution: string; submitted: { language: string; code: string } | null }[]
}
