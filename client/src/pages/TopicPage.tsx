import { AlertTriangle, BookOpen, ChevronLeft, Clock, Lightbulb, ListChecks, PlayCircle, Sigma, Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookmarkButton } from '../components/BookmarkButton'
import { Mascot } from '../components/Mascot'
import { Badge, levelTone } from '../components/ui/Badge'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import { levelLabel } from '../lib/modules'
import type { TopicDetail } from '../lib/types'
import { useFetch } from '../lib/useFetch'

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 font-semibold"><span className="text-primary">{icon}</span>{title}</h3>
      <div className="text-[15px] leading-relaxed">{children}</div>
    </section>
  )
}
const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>

export default function TopicPage() {
  const { subject, topic } = useParams()
  const { data, error, loading, reload } = useFetch<{ topic: TopicDetail }>(`/subjects/${subject}/topics/${topic}`)
  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Not found'} onRetry={reload} />
  const t = data.topic
  const n = t.notes

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={`/learn/${t.subjectSlug}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ChevronLeft className="size-4" /> {t.subjectTitle}</Link>
      <header>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge tone={levelTone[t.level]}>{levelLabel(t.level)}</Badge>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{t.estMinutes} min</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-bold">{t.title}</h1>
          <BookmarkButton kind="topic" refId={t.id} label="Mark as difficult" savedLabel="Marked difficult" />
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-4 p-4">
          {t.lessonId ? (
            <>
              <Mascot size={56} />
              <div className="flex-1">
                <div className="font-semibold">Animated micro-lesson</div>
                <div className="text-xs text-muted">{t.lessonDurationSec ? `about ${Math.round(t.lessonDurationSec / 60)} min · narrated · captions` : 'narrated · captions'}</div>
              </div>
              <LinkButton to={`/lesson/${t.lessonId}`}><PlayCircle className="size-4" />Play</LinkButton>
            </>
          ) : (
            <div className="text-sm text-muted"><span className="font-semibold text-text">Quick notes topic.</span> This topic is taught through the short notes below, so there's no animated lesson.</div>
          )}
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <Target className="size-9 shrink-0 text-primary" />
          <div className="flex-1">
            <div className="font-semibold">Practice</div>
            <div className="text-xs text-muted">{t.questionCount ? `${t.questionCount} original questions with explanations` : 'Questions coming soon'}</div>
          </div>
          {t.questionCount > 0 && <LinkButton to={`/practice/${t.subjectSlug}/${t.slug}`} variant="secondary">Start</LinkButton>}
        </Card>
      </div>

      <Card className="space-y-6 p-6">
        {n ? (
          <>
            <p className="text-lg leading-relaxed">{n.intro}</p>
            {n.prerequisites?.length ? <Section icon={<ListChecks className="size-4" />} title="Before you start"><List items={n.prerequisites} /></Section> : null}
            {n.concept && <Section icon={<BookOpen className="size-4" />} title="The idea"><p>{n.concept}</p></Section>}
            {n.definitions?.length ? (
              <Section icon={<BookOpen className="size-4" />} title="Key terms">
                <dl className="grid gap-2">{n.definitions.map((d) => <div key={d.term} className="rounded-xl bg-surface-2 px-3 py-2"><dt className="font-semibold">{d.term}</dt><dd className="text-muted">{d.meaning}</dd></div>)}</dl>
              </Section>
            ) : null}
            {n.formulas?.length ? (
              <Section icon={<Sigma className="size-4" />} title="Formulas & rules">
                <div className="grid gap-2">{n.formulas.map((f) => <div key={f} className="rounded-xl border border-primary/30 bg-primary-soft px-3 py-2 font-mono text-sm">{f}</div>)}</div>
              </Section>
            ) : null}
            {n.examples?.map((e, i) => (
              <Section key={i} icon={<Lightbulb className="size-4" />} title={`Worked example ${i + 1}`}>
                {/* The first line is the question; any further lines are code, shown as written. */}
                <p className="font-medium">{e.q.split('\n')[0]}</p>
                {e.q.includes('\n') && <pre className="mt-2 overflow-x-auto rounded-xl bg-surface-2 p-3 font-mono text-sm">{e.q.split('\n').slice(1).join('\n')}</pre>}
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">{e.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
                <p className="mt-2 font-semibold text-success">Answer: {e.answer}</p>
              </Section>
            ))}
            {n.applications?.length ? <Section icon={<Lightbulb className="size-4" />} title="Where you'll use this"><List items={n.applications} /></Section> : null}
            {n.mistakes?.length ? <Section icon={<AlertTriangle className="size-4" />} title="Common mistakes"><List items={n.mistakes} /></Section> : null}
            {n.recap?.length ? (
              <div className="rounded-2xl bg-success-soft p-4">
                <h3 className="font-semibold text-success">Quick recap</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5">{n.recap.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            ) : null}
          </>
        ) : (
          <EmptyState title="Notes are being written" icon={<BookOpen className="size-6" />}>
            Short revision notes for this topic haven't been added yet.{t.lessonId ? ' The animated lesson above covers the core idea.' : ''}
          </EmptyState>
        )}
      </Card>
    </div>
  )
}
