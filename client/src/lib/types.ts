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
