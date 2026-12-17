import { ArrowRight, BookOpen, CheckCircle2, ClipboardCheck, Code2, Flame, Layers, Lightbulb, RotateCcw, Target, Timer, TrendingDown, TrendingUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge } from '../components/ui/Badge'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'

interface TopicStat { topicSlug: string; title: string; subjectSlug: string; subjectTitle: string; accuracy: number; attempts: number }
interface Day { day: string; minutes: number; questions: number; correct: number; lessons: number }
interface AnalyticsData {
  totals: {
    minutes: number; questions: number; accuracy: number | null; lessonsDone: number; lessonsTotal: number
    testsTaken: number; mocksTaken: number; codingSolved: number; codingTotal: number
    cardsKnown: number; cardsRevise: number; streak: number; activeDays: number
  }
  daily: Day[]
  subjects: { slug: string; title: string; topicsTotal: number; topicsStarted: number; attempts: number; accuracy: number | null; lessonMinutes: number }[]
  weak: TopicStat[]
  strong: TopicStat[]
  tests: { id: number; label: string; kind: string; day: string; score: number; total: number; percent: number }[]
  recommendations: { kind: 'practice' | 'lesson' | 'test' | 'revise' | 'start'; title: string; reason: string; href: string }[]
}

const fmtMinutes = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`)
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

// Chart styling follows the app tokens, so light/dark both work without extra code.
const axis = { stroke: 'var(--border)', tick: { fill: 'var(--muted)', fontSize: 12 }, tickLine: false } as const
const grid = { stroke: 'var(--border)', strokeDasharray: undefined, vertical: false } as const

function Stat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: ReactNode; sub?: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>
      <div className="min-w-0">
        <div className="text-xl font-bold leading-tight">{value}</div>
        <div className="truncate text-xs text-muted">{label}</div>
        {sub && <div className="truncate text-[11px] text-muted/80">{sub}</div>}
      </div>
    </Card>
  )
}

function ChartCard({ title, subtitle, table, children, actions }: { title: string; subtitle: string; table: ReactNode; children: ReactNode; actions?: ReactNode }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-xs text-muted">{subtitle}</p>
        </div>
        <div className="flex items-center gap-1">
          {actions}
          <button onClick={() => setAsTable((v) => !v)} className="rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-surface-2 hover:text-text" aria-pressed={asTable}>
            {asTable ? 'Chart' : 'Table'}
          </button>
        </div>
      </div>
      {asTable ? <div className="max-h-60 overflow-auto">{table}</div> : children}
    </Card>
  )
}

function Tip({ active, payload, render }: { active?: boolean; payload?: { payload: unknown }[]; render: (p: never) => ReactNode }) {
  if (!active || !payload?.length) return null
  return <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-card">{render(payload[0].payload as never)}</div>
}

function SimpleTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-sm tabular-nums">
      <thead><tr className="text-left text-xs text-muted">{head.map((h) => <th key={h} className="pb-1 font-medium">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className="py-1.5">{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

function ActivityChart({ daily }: { daily: Day[] }) {
  const [metric, setMetric] = useState<'minutes' | 'questions'>('minutes')
  const label = metric === 'minutes' ? 'Minutes studied' : 'Questions answered'
  const toggle = (
    <div className="mr-1 flex rounded-lg bg-surface-2 p-0.5 text-xs" role="group" aria-label="Metric">
      {(['minutes', 'questions'] as const).map((m) => (
        <button key={m} onClick={() => setMetric(m)} aria-pressed={metric === m}
          className={`rounded-md px-2 py-0.5 font-medium capitalize ${metric === m ? 'bg-surface text-text shadow-sm' : 'text-muted'}`}>{m}</button>
      ))}
    </div>
  )
  return (
    <ChartCard title="Daily activity" subtitle={`${label}, last 30 days`} actions={toggle}
      table={<SimpleTable head={['Day', 'Minutes', 'Questions', 'Correct']} rows={[...daily].reverse().filter((d) => d.minutes || d.questions).map((d) => [fmtDay(d.day), d.minutes, d.questions, d.correct])} />}>
      <div className="h-56" role="img" aria-label={`${label} per day for the last 30 days`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daily} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="day" {...axis} tickFormatter={fmtDay} minTickGap={24} />
            <YAxis {...axis} axisLine={false} allowDecimals={false} />
            <Tooltip cursor={{ fill: 'var(--primary-soft)' }} content={<Tip render={(d: Day) => (
              <><div className="font-semibold">{fmtDay(d.day)}</div><div className="text-muted">{d.minutes} min · {d.questions} questions · {d.correct} correct</div></>
            )} />} />
            <Bar dataKey={metric} fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

function ScoreChart({ tests }: { tests: AnalyticsData['tests'] }) {
  const data = tests.map((t, i) => ({ ...t, n: i + 1 }))
  return (
    <ChartCard title="Test score history" subtitle={`Score % for your last ${tests.length} test${tests.length === 1 ? '' : 's'}`}
      table={<SimpleTable head={['Test', 'Date', 'Score', '%']} rows={[...tests].reverse().map((t) => [t.label, fmtDay(t.day), `${t.score}/${t.total}`, t.percent])} />}>
      {tests.length ? (
        <div className="h-56" role="img" aria-label={`Test scores over your last ${tests.length} tests. Latest ${tests[tests.length - 1].percent}%`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="n" {...axis} tickFormatter={(n) => `#${n}`} />
              <YAxis {...axis} axisLine={false} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} />
              <Tooltip cursor={{ stroke: 'var(--border)' }} content={<Tip render={(t: (typeof data)[number]) => (
                <><div className="font-semibold">{t.label}</div><div className="text-muted">{fmtDay(t.day)} · {t.score}/{t.total} ({t.percent}%)</div></>
              )} />} />
              <Line type="linear" dataKey="percent" stroke="var(--primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                dot={{ r: 4, fill: 'var(--primary)', stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 6, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="grid h-56 place-items-center text-center text-sm text-muted">
          <div>No tests yet.<br /><Link to="/tests" className="font-semibold text-primary">Take a short topic test</Link></div>
        </div>
      )}
    </ChartCard>
  )
}

const recIcon = { practice: Target, lesson: BookOpen, test: ClipboardCheck, revise: RotateCcw, start: Lightbulb }

function TopicList({ items, tone, empty }: { items: TopicStat[]; tone: 'danger' | 'success'; empty: string }) {
  if (!items.length) return <p className="py-3 text-sm text-muted">{empty}</p>
  return (
    <ul className="divide-y divide-border">
      {items.map((t) => (
        <li key={`${t.subjectSlug}/${t.topicSlug}`} className="flex items-center justify-between gap-3 py-2.5">
          <Link to={`/learn/${t.subjectSlug}/${t.topicSlug}`} className="min-w-0 hover:text-primary">
            <div className="truncate font-medium">{t.title}</div>
            <div className="text-xs text-muted">{t.subjectTitle} · {t.attempts} questions</div>
          </Link>
          <Badge tone={tone}>{t.accuracy}%</Badge>
        </li>
      ))}
    </ul>
  )
}

export default function Analytics() {
  const user = useAuth((s) => s.user)
  const { data, error, loading, reload } = useFetch<AnalyticsData>(user ? '/me/analytics' : null)

  if (!user) {
    return (
      <Card className="mx-auto max-w-xl p-6">
        <EmptyState title="Sign up to see your progress">
          Analytics are built from your own lessons, practice and tests. <Link to="/signup" className="font-semibold text-primary">Create a free account</Link>
        </EmptyState>
      </Card>
    )
  }
  if (loading && !data) {
    return <div className="space-y-4"><Skeleton className="h-10 w-60" /><div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div><Skeleton className="h-72" /></div>
  }
  if (error || !data) return <ErrorState message={error ?? 'Could not load analytics'} onRetry={reload} />

  const t = data.totals
  const isNew = t.questions === 0 && t.minutes === 0 && t.testsTaken === 0

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Your progress</h1>
        <p className="mt-1 text-muted">Built only from what you have done here: lessons, practice, tests and flashcards.</p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Totals">
        <Stat icon={<Timer className="size-5" />} label="Study time" value={fmtMinutes(t.minutes)} />
        <Stat icon={<Target className="size-5" />} label="Accuracy" value={t.accuracy === null ? '—' : `${t.accuracy}%`} sub={`${t.questions} Qs`} />
        <Stat icon={<Flame className="size-5" />} label="Day streak" value={t.streak} sub={`${t.activeDays} active`} />
        <Stat icon={<BookOpen className="size-5" />} label="Lessons done" value={`${t.lessonsDone}/${t.lessonsTotal}`} />
        <Stat icon={<ClipboardCheck className="size-5" />} label="Tests taken" value={t.testsTaken} sub={`${t.mocksTaken} mock`} />
        <Stat icon={<Code2 className="size-5" />} label="Coding solved" value={`${t.codingSolved}/${t.codingTotal}`} />
      </section>

      {isNew && (
        <Card className="p-6">
          <EmptyState title="Your charts will fill in as you study">
            Watch a micro-lesson or try a few practice questions to get started. <Link to="/learn" className="font-semibold text-primary">Go to Learn</Link>
          </EmptyState>
        </Card>
      )}

      {data.recommendations.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Lightbulb className="size-5 text-primary" />What to do next</h2>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {data.recommendations.map((r) => {
              const Icon = recIcon[r.kind]
              return (
                <li key={r.href + r.title}>
                  <Link to={r.href} className="group flex items-center gap-3 rounded-xl border border-border p-3 transition hover:border-primary hover:bg-primary-soft/40">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary"><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.title}</span>
                      <span className="block truncate text-xs text-muted">{r.reason}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ActivityChart daily={data.daily} />
        <ScoreChart tests={data.tests} />
      </div>

      <Card className="p-5">
        <h2 className="font-semibold">Progress by section</h2>
        <p className="mb-3 text-xs text-muted">Topics started = topics where you opened a lesson or answered a question.</p>
        <ul className="divide-y divide-border">
          {data.subjects.map((s) => {
            const pct = s.topicsTotal ? Math.round((100 * s.topicsStarted) / s.topicsTotal) : 0
            return (
              <li key={s.slug} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,14rem)_1fr_auto] sm:items-center sm:gap-4">
                <Link to={`/learn/${s.slug}`} className="truncate font-medium hover:text-primary">{s.title}</Link>
                <div className="flex items-center gap-3">
                  <ProgressBar value={pct} className="flex-1" />
                  <span className="w-20 shrink-0 text-right text-xs tabular-nums text-muted">{s.topicsStarted}/{s.topicsTotal} topics</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted sm:w-48 sm:justify-end">
                  {s.lessonMinutes > 0 && <span>{fmtMinutes(s.lessonMinutes)} in lessons</span>}
                  {s.accuracy === null ? <Badge>No practice yet</Badge> : <Badge tone={s.accuracy >= 80 ? 'success' : s.accuracy >= 70 ? 'accent' : 'danger'}>{s.accuracy}% · {s.attempts} Qs</Badge>}
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold"><TrendingDown className="size-5 text-danger" />Needs work</h2>
          <p className="mb-1 text-xs text-muted">Below 70% accuracy, at least 3 questions answered.</p>
          <TopicList items={data.weak} tone="danger" empty="No weak topics right now." />
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold"><TrendingUp className="size-5 text-success" />Strong topics</h2>
          <p className="mb-1 text-xs text-muted">80% accuracy or higher, at least 3 questions answered.</p>
          <TopicList items={data.strong} tone="success" empty="Keep practising — strong topics will show up here." />
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary"><Layers className="size-5" /></span>
          <div>
            <div className="font-semibold">Flashcards</div>
            <div className="text-xs text-muted"><CheckCircle2 className="mr-1 inline size-3.5 text-success" />{t.cardsKnown} known · {t.cardsRevise} to revise</div>
          </div>
        </div>
        <LinkButton to={t.cardsRevise ? '/flashcards?mode=revise' : '/flashcards'} variant="secondary">{t.cardsRevise ? 'Revise missed cards' : 'Open flashcards'}</LinkButton>
      </Card>
    </div>
  )
}
