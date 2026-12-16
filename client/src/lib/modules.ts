import {
  BookOpen, Brain, Calculator, Code2, Layers, Network, Puzzle, RotateCcw, Sigma, Terminal, Timer, Workflow, type LucideIcon,
} from 'lucide-react'
import type { Tone } from '../components/ui/Badge'

export interface ModuleCard {
  key: string
  title: string
  blurb: string
  to: string
  icon: LucideIcon
  tone: Tone
  subjectSlug?: string
}

/** The 12 dashboard modules. Subject cards map 1:1 to subjects in content/syllabus.json. */
export const MODULES: ModuleCard[] = [
  { key: 'numerical', title: 'Numerical Ability', blurb: 'Percentages, ratios, work & speed', to: '/learn/numerical-ability', subjectSlug: 'numerical-ability', icon: Calculator, tone: 'primary' },
  { key: 'verbal', title: 'Verbal Ability', blurb: 'Grammar, vocabulary, reading', to: '/learn/verbal-ability', subjectSlug: 'verbal-ability', icon: BookOpen, tone: 'accent' },
  { key: 'reasoning', title: 'Reasoning Ability', blurb: 'Series, relations, arrangements', to: '/learn/reasoning-ability', subjectSlug: 'reasoning-ability', icon: Brain, tone: 'success' },
  { key: 'adv-quant', title: 'Advanced Quantitative', blurb: 'Algebra, DI, multi-step problems', to: '/learn/advanced-quant', subjectSlug: 'advanced-quant', icon: Sigma, tone: 'warning' },
  { key: 'adv-reasoning', title: 'Advanced Logical Reasoning', blurb: 'Multi-constraint puzzles', to: '/learn/advanced-reasoning', subjectSlug: 'advanced-reasoning', icon: Puzzle, tone: 'primary' },
  { key: 'prog-fund', title: 'Programming Fundamentals', blurb: 'Variables, loops, arrays, recursion', to: '/learn/programming-fundamentals', subjectSlug: 'programming-fundamentals', icon: Code2, tone: 'accent' },
  { key: 'prog-logic', title: 'Programming Logic', blurb: 'Trace code, predict output', to: '/learn/programming-logic', subjectSlug: 'programming-logic', icon: Workflow, tone: 'success' },
  { key: 'dsa', title: 'Data Structures & Algorithms', blurb: 'Stacks to dynamic programming', to: '/learn/dsa', subjectSlug: 'dsa', icon: Network, tone: 'warning' },
  { key: 'coding', title: 'Coding Practice', blurb: 'Solve problems in the editor', to: '/coding', icon: Terminal, tone: 'primary' },
  { key: 'mock', title: 'Mock Tests', blurb: 'Topic, subject and full mocks', to: '/tests', icon: Timer, tone: 'danger' },
  { key: 'flashcards', title: 'Flashcards', blurb: 'Formulas and concepts, quick recall', to: '/flashcards', icon: Layers, tone: 'accent' },
  { key: 'revision', title: 'Revision Centre', blurb: 'Mistakes, weak topics, recaps', to: '/revision', icon: RotateCcw, tone: 'success' },
]

export const toneBg: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted',
  primary: 'bg-primary-soft text-primary',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
}

export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export const levelLabel = (l: string) => l.charAt(0).toUpperCase() + l.slice(1)
