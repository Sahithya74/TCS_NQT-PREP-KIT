import { AlertCircle, BookMarked, Brain, ClipboardCheck, Layers, PlayCircle, Sigma, Timer, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'

interface TopicRef { topicSlug: string; title: string; subjectSlug: string; subjectTitle: string }
interface RevisionData {
  mistakes: { count: number; repeated: number; byTopic: (TopicRef & { count: number })[] }
  weakTopics: (TopicRef & { accuracy: number; attempts: number })[]
  incompleteLessons: { lessonId: number; title: string; subjectTitle: string; lastScene: number }[]
  flashcardsDue: number
  difficultTopics: TopicRef[]
}

function Mode({ icon, title, text, to, count }: { icon: ReactNode; title: string; text: string; to: string; count?: number }) {
  return (
    <Link to={to} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-semibold">{title}{count ? <Badge tone="danger">{count}</Badge> : null}</span>
        <span className="text-sm text-muted">{text}</span>
      </span>
    </Link>
  )
}

const TopicList = ({ items, right }: { items: TopicRef[]; right?: (t: TopicRef) => ReactNode }) => (
  <ul className="divide-y divide-border">
    {items.map((t) => (
      <li key={t.subjectSlug + t.topicSlug} className="flex items-center gap-3 py-2.5">
        <Link to={`/learn/${t.subjectSlug}/${t.topicSlug}`} className="min-w-0 flex-1 hover:text-primary">
          <div className="truncate text-sm font-medium">{t.title}</div>
          <div className="text-xs text-muted">{t.subjectTitle}</div>
        </Link>
        {right?.(t)}
      </li>
    ))}
  </ul>
)

export default function Revision() {
  const user = useAuth((s) => s.user)
  const { data, error, loading, reload } = useFetch<RevisionData>(user ? '/revision' : null)

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Revision Centre</h1>
        <p className="mt-1 text-muted">Everything you need to revisit, collected automatically from your lessons, practice and tests.</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Mode icon={<Zap className="size-5" />} title="Quick revision" text="5-minute recap of the key points" to="/revision/notes?mode=quick" />
        <Mode icon={<Sigma className="size-5" />} title="Formula revision" text="All important formulas in one place" to="/revision/notes?mode=formula" />
        <Mode icon={<Brain className="size-5" />} title="Concept revision" text="Short explanations and key terms" to="/revision/notes?mode=concept" />
        <Mode icon={<AlertCircle className="size-5" />} title="Mistake revision" text="Retry questions you got wrong" to="/revision/mistakes" count={data?.mistakes.count} />
        <Mode icon={<Layers className="size-5" />} title="Flashcard revision" text="Recall practice on missed cards" to="/flashcards?mode=revise" count={data?.flashcardsDue} />
        <Mode icon={<BookMarked className="size-5" />} title="Bookmarked questions" text="Questions you saved for later" to="/revision/bookmarks" />
      </section>

      {!user ? (
        <Card className="p-6">
          <EmptyState title="Sign up to unlock personal revision">
            We'll track your mistakes, weak topics and missed flashcards for you. <Link to="/signup" className="font-semibold text-primary">Create a free account</Link>
          </EmptyState>
        </Card>
      ) : loading && !data ? <Spinner /> : error || !data ? <ErrorState message={error ?? 'Could not load'} onRetry={reload} /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-1 flex items-center gap-2 font-semibold"><ClipboardCheck className="size-5 text-primary" />Topic retest: weak topics</h2>
            <p className="mb-2 text-xs text-muted">Below 70% accuracy over at least 3 attempts.</p>
            {data.weakTopics.length ? (
              <TopicList items={data.weakTopics} right={(t) => (
                <>
                  <Badge tone="danger">{(t as RevisionData['weakTopics'][number]).accuracy}%</Badge>
                  <LinkButton to={`/tests?subject=${t.subjectSlug}&topic=${t.topicSlug}`} variant="secondary" className="h-9 px-3"><Timer className="size-4" />Retest</LinkButton>
                </>
              )} />
            ) : <p className="py-4 text-sm text-muted">No weak topics right now. Nice work!</p>}
          </Card>

          <Card className="p-5">
            <h2 className="mb-1 flex items-center gap-2 font-semibold"><AlertCircle className="size-5 text-danger" />Mistakes by topic</h2>
            <p className="mb-2 text-xs text-muted">{data.mistakes.count} questions still wrong{data.mistakes.repeated ? `, ${data.mistakes.repeated} of them missed more than once` : ''}.</p>
            {data.mistakes.byTopic.length ? (
              <TopicList items={data.mistakes.byTopic} right={(t) => <Badge tone="warning">{(t as RevisionData['mistakes']['byTopic'][number]).count}</Badge>} />
            ) : <p className="py-4 text-sm text-muted">No open mistakes. Answers you get wrong will show up here.</p>}
            {data.mistakes.count > 0 && <LinkButton to="/revision/mistakes" className="mt-3 w-full">Revise all mistakes</LinkButton>}
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 flex items-center gap-2 font-semibold"><PlayCircle className="size-5 text-primary" />Unfinished lessons</h2>
            {data.incompleteLessons.length ? (
              <ul className="divide-y divide-border">
                {data.incompleteLessons.map((l) => (
                  <li key={l.lessonId} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{l.title}</div><div className="text-xs text-muted">{l.subjectTitle} · stopped at scene {l.lastScene + 1}</div></div>
                    <LinkButton to={`/lesson/${l.lessonId}`} variant="secondary" className="h-9 px-3">Resume</LinkButton>
                  </li>
                ))}
              </ul>
            ) : <p className="py-4 text-sm text-muted">No unfinished lessons.</p>}
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 flex items-center gap-2 font-semibold"><BookMarked className="size-5 text-primary" />Marked as difficult</h2>
            {data.difficultTopics.length ? <TopicList items={data.difficultTopics} /> : (
              <p className="py-4 text-sm text-muted">Use “Mark as difficult” on any topic page to keep it here.</p>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}

interface NotesItem { topicSlug: string; title: string; subjectSlug: string; subjectTitle: string; recap?: string[]; formulas?: string[]; concept?: string; definitions?: { term: string; meaning: string }[] }
const MODES = { quick: 'Quick revision', formula: 'Formula revision', concept: 'Concept revision' } as const

export function RevisionNotes() {
  const [params, setParams] = useSearchParams()
  const user = useAuth((s) => s.user)
  const mode = (['quick', 'formula', 'concept'].includes(params.get('mode') ?? '') ? params.get('mode') : 'quick') as keyof typeof MODES
  const scope = user && params.get('scope') !== 'all' ? 'mine' : 'all'
  const { data, error, loading, reload } = useFetch<{ items: NotesItem[] }>(`/revision/notes?mode=${mode}&scope=${scope}`)
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); p.set(k, v); setParams(p, { replace: true }) }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/revision" className="text-sm text-muted hover:text-text">← Revision Centre</Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">{MODES[mode]}</h1>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-xl border border-border bg-surface p-1 text-sm">
            {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => (
              <button key={m} onClick={() => set('mode', m)} className={`rounded-lg px-3 py-1 ${mode === m ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>{m[0].toUpperCase() + m.slice(1)}</button>
            ))}
          </div>
          {user && (
            <div className="flex rounded-xl border border-border bg-surface p-1 text-sm">
              <button onClick={() => set('scope', 'mine')} className={`rounded-lg px-3 py-1 ${scope === 'mine' ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>My topics</button>
              <button onClick={() => set('scope', 'all')} className={`rounded-lg px-3 py-1 ${scope === 'all' ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>All topics</button>
            </div>
          )}
        </div>
      </header>

      {loading && !data ? <Spinner /> : error || !data ? <ErrorState message={error ?? 'Could not load'} onRetry={reload} /> : !data.items.length ? (
        <Card className="p-6"><EmptyState title="Nothing to revise here yet">
          {scope === 'mine' ? <>Study a lesson or practise a topic first, or <button className="font-semibold text-primary" onClick={() => set('scope', 'all')}>see all topics</button>.</> : 'Revision notes will appear as topic notes are added.'}
        </EmptyState></Card>
      ) : (
        <div className="space-y-3">
          {data.items.map((it) => (
            <Card key={it.subjectSlug + it.topicSlug} className="p-5">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <Link to={`/learn/${it.subjectSlug}/${it.topicSlug}`} className="font-semibold hover:text-primary">{it.title}</Link>
                <span className="text-xs text-muted">{it.subjectTitle}</span>
              </div>
              {it.recap && <ul className="list-disc space-y-1 pl-5 text-[15px]">{it.recap.map((r) => <li key={r}>{r}</li>)}</ul>}
              {it.formulas && <div className="grid gap-2">{it.formulas.map((f) => <div key={f} className="rounded-xl bg-primary-soft px-3 py-2 font-mono text-sm">{f}</div>)}</div>}
              {it.concept && (
                <>
                  <p className="text-[15px] leading-relaxed">{it.concept}</p>
                  {it.definitions && it.definitions.length > 0 && (
                    <dl className="mt-3 grid gap-2 sm:grid-cols-2">{it.definitions.map((d) => <div key={d.term} className="rounded-xl bg-surface-2 px-3 py-2 text-sm"><dt className="font-semibold">{d.term}</dt><dd className="text-muted">{d.meaning}</dd></div>)}</dl>
                  )}
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
