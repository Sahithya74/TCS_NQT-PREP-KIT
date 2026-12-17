import { BookCheck, Clock, FileStack, Info, Layers3, Timer, Trophy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ErrorState, Spinner } from '../components/ui/States'
import { api } from '../lib/api'
import type { TestSession } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'
import { useTestRun } from '../store/testRun'

interface Catalog {
  mock: { title: string; durationMin: number; source?: string; disclaimer?: string; sections: { key: string; name: string; part?: string; minutes: number; questions: number; type?: string; available: number }[] } | null
  subjects: { slug: string; title: string; questionCount: number }[]
  topics: { subject: string; slug: string; title: string; questionCount: number }[]
}

const selectCls = 'h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm'

function Level({ n, icon, title, text, children }: { n: number; icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted">Level {n}</div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted">{text}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-1 flex-col justify-end gap-3">{children}</div>
    </Card>
  )
}

export default function TestCentre() {
  const [params] = useSearchParams()
  const user = useAuth((s) => s.user)
  const nav = useNavigate()
  const { session, begin } = useTestRun()
  const { data, error, loading, reload } = useFetch<Catalog>('/tests/catalog')
  const history = useFetch<{ attempts: { id: number; label: string; score: number; total: number; secondsTaken: number; createdAt: string }[] }>(user ? '/tests/attempts' : null)

  const [topicKey, setTopicKey] = useState(params.get('subject') && params.get('topic') ? `${params.get('subject')}/${params.get('topic')}` : '')
  const [count, setCount] = useState(10)
  const [difficulty, setDifficulty] = useState('all')
  const [subject, setSubject] = useState(params.get('subject') ?? '')
  const [section, setSection] = useState('numerical')
  const [starting, setStarting] = useState<string | null>(null)
  const [startError, setStartError] = useState<string | null>(null)

  const start = async (key: string, body: Record<string, unknown>) => {
    setStarting(key); setStartError(null)
    try {
      begin(await api<TestSession>('/tests/start', { json: body }))
      nav('/tests/run')
    } catch (e) { setStartError((e as Error).message) } finally { setStarting(null) }
  }

  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Could not load tests'} onRetry={reload} />

  const topicsWithQs = data.topics
  const subjectsWithQs = data.subjects.filter((s) => s.questionCount > 0)
  const sectional = data.mock?.sections.filter((s) => s.type !== 'coding') ?? []
  const selTopic = topicKey || (topicsWithQs[0] ? `${topicsWithQs[0].subject}/${topicsWithQs[0].slug}` : '')
  const selSubject = subject || subjectsWithQs[0]?.slug || ''

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Test Centre</h1>
        <p className="mt-1 text-muted">Start small with a topic test, then build up to a full timed mock.</p>
      </header>

      {session && (
        <Card className="flex flex-wrap items-center gap-3 border-primary/40 p-4">
          <Timer className="size-5 text-primary" />
          <span className="flex-1 text-sm"><b>{session.label}</b> is still in progress.</span>
          <Button onClick={() => nav('/tests/run')}>Resume test</Button>
        </Card>
      )}
      {startError && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{startError}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Level n={1} icon={<BookCheck className="size-5" />} title="Topic test" text="One topic, your choice of length and difficulty. Instant results.">
          {topicsWithQs.length ? (
            <>
              <select className={selectCls} value={selTopic} onChange={(e) => setTopicKey(e.target.value)} aria-label="Topic">
                {topicsWithQs.map((t) => <option key={t.subject + t.slug} value={`${t.subject}/${t.slug}`}>{t.title} ({t.questionCount} Qs)</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select className={selectCls} value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Number of questions">
                  {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}
                </select>
                <select className={selectCls} value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty">
                  {['all', 'easy', 'medium', 'hard'].map((d) => <option key={d} value={d}>{d === 'all' ? 'Mixed difficulty' : d[0].toUpperCase() + d.slice(1)}</option>)}
                </select>
              </div>
              <Button loading={starting === 'topic'} onClick={() => { const [s, t] = selTopic.split('/'); start('topic', { kind: 'topic', subject: s, topic: t, count, difficulty }) }}>Start topic test</Button>
            </>
          ) : <p className="text-sm text-muted">No topic has questions yet.</p>}
        </Level>

        <Level n={2} icon={<Layers3 className="size-5" />} title="Subject test" text="Mixed questions across a whole subject, 1 minute per question.">
          {subjectsWithQs.length ? (
            <>
              <select className={selectCls} value={selSubject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
                {subjectsWithQs.map((s) => <option key={s.slug} value={s.slug}>{s.title} ({s.questionCount} Qs)</option>)}
              </select>
              <Button loading={starting === 'subject'} onClick={() => start('subject', { kind: 'subject', subject: selSubject, count: 20 })}>Start subject test</Button>
            </>
          ) : <p className="text-sm text-muted">No subject has questions yet.</p>}
        </Level>

        <Level n={3} icon={<FileStack className="size-5" />} title="Sectional test" text="One section of the mock, with its own time limit and question count.">
          <select className={selectCls} value={section} onChange={(e) => setSection(e.target.value)} aria-label="Section">
            {sectional.map((s) => <option key={s.key} value={s.key} disabled={!s.available}>{s.name} · {s.questions} Qs · {s.minutes} min{s.available ? '' : ' (no questions yet)'}</option>)}
          </select>
          <Button loading={starting === 'sectional'} onClick={() => start('sectional', { kind: 'sectional', section })}>Start sectional test</Button>
        </Level>

        <Level n={4} icon={<Trophy className="size-5" />} title={data.mock?.title ?? 'Full mock'} text={`Section-wise timing, ${data.mock?.durationMin ?? 0} minutes in total. Each section locks when its time ends.`}>
          {data.mock && (
            <div className="space-y-1.5 text-sm">
              {data.mock.sections.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2"><Badge tone={s.part === 'Advanced' ? 'warning' : 'accent'}>{s.part}</Badge>{s.name}</span>
                  <span className="shrink-0 text-muted">{s.questions} Qs · {s.minutes} min</span>
                </div>
              ))}
            </div>
          )}
          <Button loading={starting === 'mock'} onClick={() => start('mock', { kind: 'mock' })}>Start full mock</Button>
        </Level>
      </div>

      {data.mock && (
        <p className="flex gap-2 rounded-xl bg-surface-2 p-3 text-xs text-muted"><Info className="mt-0.5 size-4 shrink-0" />{data.mock.disclaimer} {data.mock.source}</p>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Your past results</h2>
        {!user ? (
          <Card className="p-5 text-sm text-muted"><Link to="/signup" className="font-semibold text-primary">Sign up</Link> to keep a history of your test scores.</Card>
        ) : history.data?.attempts.length ? (
          <Card className="divide-y divide-border">
            {history.data.attempts.map((a) => (
              <Link key={a.id} to={`/tests/result/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2 first:rounded-t-2xl last:rounded-b-2xl">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{a.label}</div>
                  <div className="flex items-center gap-1 text-xs text-muted"><Clock className="size-3" />{new Date(a.createdAt).toLocaleString()} · {Math.round(a.secondsTaken / 60)} min</div>
                </div>
                <Badge tone={a.total && a.score / a.total >= 0.7 ? 'success' : 'warning'}>{a.score}/{a.total}</Badge>
              </Link>
            ))}
          </Card>
        ) : <Card className="p-5 text-sm text-muted">No tests taken yet. A 5-question topic test is a great first step.</Card>}
      </section>
    </div>
  )
}
