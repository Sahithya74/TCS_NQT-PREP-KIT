import { CheckCircle2, Clock, MinusCircle, RotateCcw, Target, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Mascot } from '../components/Mascot'
import { QuestionView } from '../components/question/QuestionView'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar, ProgressRing } from '../components/ui/Progress'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import type { TestResult as Result } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { useTestRun } from '../store/testRun'

type Filter = 'all' | 'incorrect' | 'unanswered' | 'correct'

function ResultView({ r }: { r: Result }) {
  const [filter, setFilter] = useState<Filter>('all')
  const answered = r.review.filter((x) => x.answered)
  const correct = r.review.filter((x) => x.correct)
  const pct = r.total ? (100 * r.score) / r.total : 0
  const accuracy = answered.length ? Math.round((100 * correct.length) / answered.length) : 0
  const shown = r.review.filter((x) => filter === 'all' || (filter === 'correct' ? x.correct : filter === 'incorrect' ? x.answered && !x.correct : !x.answered))
  const counts: Record<Filter, number> = { all: r.review.length, incorrect: answered.length - correct.length, unanswered: r.review.length - answered.length, correct: correct.length }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card className="flex flex-col items-center gap-6 p-6 sm:flex-row">
        <ProgressRing value={pct} size={120} label="score" />
        <div className="flex-1 text-center sm:text-left">
          <div className="text-sm text-muted">{r.label}</div>
          <h1 className="text-3xl font-bold">{r.score} / {r.total}</h1>
          <div className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted sm:justify-start">
            <span className="inline-flex items-center gap-1"><Clock className="size-4" />{Math.floor(r.secondsTaken / 60)} min {r.secondsTaken % 60} s</span>
            <span className="inline-flex items-center gap-1"><Target className="size-4" />{accuracy}% accuracy on attempted</span>
            <span>{answered.length} of {r.total} attempted</span>
          </div>
        </div>
        <Mascot size={90} mood={pct >= 70 ? 'excited' : 'thinking'} />
      </Card>

      {r.sections.length > 1 && (
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Section-wise performance</h2>
          <div className="space-y-3">
            {r.sections.map((s) => (
              <div key={s.key} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[220px_1fr_auto]">
                <span className="text-sm font-medium">{s.name}</span>
                <ProgressBar value={s.total ? (100 * s.score) / s.total : 0} tone={s.total && s.score / s.total >= 0.7 ? 'success' : 'primary'} className="order-3 col-span-2 sm:order-none sm:col-span-1" />
                <span className="text-sm tabular-nums text-muted">{s.coding ? `${s.coding} coding (self-review)` : `${s.score}/${s.total}`}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <LinkButton to="/tests"><RotateCcw className="size-4" />Take another test</LinkButton>
        <LinkButton to="/revision" variant="secondary">Revise mistakes</LinkButton>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Review answers</h2>
          <div className="flex gap-1 rounded-xl border border-border bg-surface p-1 text-sm">
            {(['all', 'incorrect', 'unanswered', 'correct'] as Filter[]).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-lg px-3 py-1.5 capitalize ${filter === f ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>{f} ({counts[f]})</button>
            ))}
          </div>
        </div>
        {shown.length ? shown.map((x) => (
          <Card key={x.question.id} className="p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              {x.correct ? <><CheckCircle2 className="size-4 text-success" /><span className="text-success">Correct</span></>
                : x.answered ? <><XCircle className="size-4 text-danger" /><span className="text-danger">Incorrect</span></>
                : <><MinusCircle className="size-4 text-muted" /><span className="text-muted">Not answered</span></>}
            </div>
            <QuestionView q={x.question} answer={x.answer ?? undefined} onAnswer={() => {}} disabled skipped={!x.answered} index={r.review.indexOf(x)}
              result={{ correct: x.correct, correctAnswer: x.correctAnswer, correctValue: x.correctValue, explanation: x.explanation }} />
          </Card>
        )) : <Card className="p-5"><EmptyState title="Nothing in this filter" /></Card>}
      </section>

      {r.coding.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Coding (self-review)</h2>
          {r.coding.map((c) => (
            <Card key={c.id} className="space-y-3 p-5">
              <h3 className="font-semibold">{c.title}</h3>
              {c.submitted?.code ? <pre className="max-h-72 overflow-auto rounded-xl bg-[#1b1736] p-3 font-mono text-sm text-[#e6e1ff]">{c.submitted.code}</pre> : <p className="text-sm text-muted">No code submitted.</p>}
              <div className="rounded-xl bg-success-soft p-3 text-sm"><b>Reference approach: </b>{c.solution}</div>
            </Card>
          ))}
        </section>
      )}
    </div>
  )
}

export default function TestResult() {
  const { id } = useParams()
  const last = useTestRun((s) => s.lastResult)
  const fromStore = last && (!id || String(last.attemptId) === id) ? last : null
  const { data, error, loading, reload } = useFetch<Result>(!fromStore && id ? `/tests/attempts/${id}` : null)
  const r = fromStore ?? data
  if (r) return <ResultView r={r} />
  if (loading) return <Spinner label="Loading result…" />
  if (error) return <ErrorState message={error} onRetry={reload} />
  return <EmptyState title="No result to show"><Link to="/tests" className="text-primary">Go to the Test Centre</Link></EmptyState>
}
