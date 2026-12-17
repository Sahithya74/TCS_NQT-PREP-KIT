import { ArrowLeft, ArrowRight, ChevronLeft, RotateCcw, Timer, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookmarkButton } from '../components/BookmarkButton'
import { isAnswered, QuestionView } from '../components/question/QuestionView'
import { Mascot } from '../components/Mascot'
import { Button, LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressRing } from '../components/ui/Progress'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import { api } from '../lib/api'
import type { Answer, CheckResult, Question } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'

type Diff = 'all' | 'easy' | 'medium' | 'hard'

/** Practice runner. source=topic (default) uses /practice/:subject/:topic; mistakes/bookmarks come from the Revision Centre. */
export default function PracticePage({ source = 'topic' }: { source?: 'topic' | 'mistakes' | 'bookmarks' }) {
  const { subject, topic } = useParams()
  const user = useAuth((s) => s.user)
  const [diff, setDiff] = useState<Diff>('all')
  const { data: raw, error, loading, reload } = useFetch<{ topic?: { title: string; subjectTitle: string }; questions: Question[] }>(
    source === 'mistakes' ? '/revision/mistakes' : source === 'bookmarks' ? '/bookmarks' : `/practice/${subject}/${topic}?difficulty=${diff}`)
  const data = raw && { questions: raw.questions, topic: raw.topic ?? { title: 'Bookmarked questions', subjectTitle: 'Revision Centre' } }
  const isTopic = source === 'topic'
  const [onlyIds, setOnlyIds] = useState<number[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<number, Answer>>({})
  const [results, setResults] = useState<Record<number, CheckResult>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)

  const questions = useMemo(() => (data?.questions ?? []).filter((q) => !onlyIds || onlyIds.includes(q.id)), [data, onlyIds])
  const q = questions[idx]
  const reset = (ids: number[] | null) => {
    setOnlyIds(ids); setIdx(0); setFinished(false)
    const keep = (r: Record<number, unknown>) => Object.fromEntries(Object.entries(r).filter(([k]) => ids && !ids.includes(Number(k))))
    setAnswers(keep(answers) as Record<number, Answer>); setResults(keep(results) as Record<number, CheckResult>)
  }

  if (loading && !data) return <Spinner label="Loading questions…" />
  if (error || !data) return <ErrorState message={error ?? 'Not found'} onRetry={reload} />

  const back = <Link to={isTopic ? `/learn/${subject}/${topic}` : '/revision'} className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ChevronLeft className="size-4" /> {isTopic ? data.topic.title : 'Revision Centre'}</Link>

  const submit = async () => {
    if (!q) return
    setSubmitting(true); setSubmitError(null)
    try {
      const r = await api<CheckResult>(`/questions/${q.id}/check`, { json: { answer: answers[q.id] } })
      setResults({ ...results, [q.id]: r })
    } catch (e) { setSubmitError((e as Error).message) } finally { setSubmitting(false) }
  }
  const retry = () => {
    const a = { ...answers }; delete a[q.id]
    const r = { ...results }; delete r[q.id]
    setAnswers(a); setResults(r)
  }

  const answered = questions.filter((x) => results[x.id])
  const correct = answered.filter((x) => results[x.id].correct)

  if (finished) {
    const wrong = questions.filter((x) => results[x.id] && !results[x.id].correct).map((x) => x.id)
    const pct = answered.length ? (100 * correct.length) / answered.length : 0
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        {back}
        <Card className="flex flex-col items-center gap-4 p-8 text-center">
          <Mascot size={96} mood={pct >= 70 ? 'excited' : 'thinking'} />
          <h1 className="text-2xl font-bold">{pct >= 70 ? 'Great practice!' : 'Good effort, keep going!'}</h1>
          <ProgressRing value={pct} label="accuracy" size={110} />
          <p className="text-muted">You got <b className="text-text">{correct.length}</b> of <b className="text-text">{answered.length}</b> answered questions right.</p>
          <div className="flex flex-wrap justify-center gap-2">
            {wrong.length > 0 && <Button onClick={() => reset(wrong)}><RotateCcw className="size-4" />Retry {wrong.length} incorrect</Button>}
            <Button variant="secondary" onClick={() => reset(null)}>Practise again</Button>
            {isTopic && <LinkButton to={`/tests?subject=${subject}&topic=${topic}`} variant="secondary"><Timer className="size-4" />Take topic test</LinkButton>}
          </div>
          {!user && <p className="text-sm text-muted"><Link to="/signup" className="font-semibold text-primary">Sign up</Link> to keep your mistakes for revision.</p>}
          {user && wrong.length > 0 && <p className="text-sm text-muted">Your mistakes are saved in the <Link to="/revision" className="font-semibold text-primary">Revision Centre</Link>.</p>}
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {back}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isTopic ? `Practice: ${data.topic.title}` : data.topic.title}</h1>
          <p className="text-sm text-muted">Original practice questions · answers are shown only after you submit</p>
        </div>
        {!onlyIds && isTopic && (
          <div className="flex gap-1 rounded-xl border border-border bg-surface p-1 text-sm" role="tablist" aria-label="Difficulty">
            {(['all', 'easy', 'medium', 'hard'] as Diff[]).map((d) => (
              <button key={d} role="tab" aria-selected={diff === d} onClick={() => { setDiff(d); setIdx(0) }}
                className={`rounded-lg px-3 py-1.5 capitalize ${diff === d ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>{d}</button>
            ))}
          </div>
        )}
      </header>

      {!questions.length ? (
        <Card className="p-6">{source === 'mistakes' ? <EmptyState title="No mistakes to revise 🎉">Every question you got wrong has since been answered correctly. Keep practising to find new weak spots.</EmptyState>
          : source === 'bookmarks' ? <EmptyState title="No bookmarked questions">Use the Save button on any practice question to collect it here.</EmptyState>
          : <EmptyState title="No questions here yet">Try a different difficulty, or come back soon. We're adding more original questions.</EmptyState>}</Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5" aria-label="Questions">
            {questions.map((x, i) => {
              const r = results[x.id]
              return (
                <button key={x.id} onClick={() => setIdx(i)} aria-label={`Question ${i + 1}`} aria-current={i === idx}
                  className={`size-9 rounded-lg text-sm font-semibold ${i === idx ? 'ring-2 ring-primary ring-offset-2 ring-offset-bg' : ''} ${r ? (r.correct ? 'bg-success text-white' : 'bg-danger text-white') : 'bg-surface border border-border'}`}>
                  {i + 1}
                </button>
              )
            })}
          </div>

          <Card className="p-5 sm:p-6">
            <QuestionView key={q.id} q={q} index={idx} answer={answers[q.id]} result={results[q.id]} onAnswer={(a) => setAnswers({ ...answers, [q.id]: a })} />
            {submitError && <p className="mt-3 text-sm text-danger">{submitError}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button variant="ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ArrowLeft className="size-4" />Previous</Button>
              <BookmarkButton kind="question" refId={q.id} />
              <div className="ml-auto flex gap-2">
                {!results[q.id] && <Button onClick={submit} loading={submitting} disabled={!isAnswered(q, answers[q.id])}>Submit answer</Button>}
                {results[q.id] && !results[q.id].correct && <Button variant="secondary" onClick={retry}><RotateCcw className="size-4" />Retry</Button>}
                {results[q.id] && (idx < questions.length - 1
                  ? <Button onClick={() => setIdx(idx + 1)}>Next<ArrowRight className="size-4" /></Button>
                  : <Button onClick={() => setFinished(true)}><Trophy className="size-4" />See results</Button>)}
              </div>
            </div>
          </Card>
          <p className="text-center text-sm text-muted">{correct.length} correct · {answered.length - correct.length} incorrect · {questions.length - answered.length} left
            {answered.length > 0 && <> · <button onClick={() => setFinished(true)} className="font-semibold text-primary hover:underline">Finish now</button></>}</p>
        </>
      )}
    </div>
  )
}
