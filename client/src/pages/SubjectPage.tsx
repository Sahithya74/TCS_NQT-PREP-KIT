import { CheckCircle2, ChevronLeft, Circle, Clock, FileText, PlayCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, levelTone } from '../components/ui/Badge'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/Progress'
import { ErrorState, Spinner } from '../components/ui/States'
import { LEVELS, levelLabel, MODULES, toneBg } from '../lib/modules'
import type { Level, TopicRow } from '../lib/types'
import { useFetch } from '../lib/useFetch'

interface Resp { subject: { slug: string; title: string; description: string; section: string }; topics: TopicRow[] }

export default function SubjectPage() {
  const { subject } = useParams()
  const { data, error, loading, reload } = useFetch<Resp>(`/subjects/${subject}`)
  const [filter, setFilter] = useState<Level | 'all'>('all')

  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Not found'} onRetry={reload} />

  const mod = MODULES.find((m) => m.subjectSlug === data.subject.slug)
  const Icon = mod?.icon
  const done = data.topics.filter((t) => t.completed).length
  const totalMin = data.topics.reduce((a, t) => a + t.estMinutes, 0)
  const first = data.topics.find((t) => !t.completed) ?? data.topics[0]
  const shown = filter === 'all' ? LEVELS : [filter]

  return (
    <div className="space-y-6">
      <Link to="/learn" className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ChevronLeft className="size-4" /> All subjects</Link>
      <Card className="p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {Icon && mod && <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${toneBg[mod.tone]}`}><Icon className="size-7" /></span>}
          <div className="flex-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">{data.subject.section} section</div>
            <h1 className="text-2xl font-bold">{data.subject.title}</h1>
            <p className="mt-1 max-w-2xl text-muted">{data.subject.description}</p>
          </div>
          {first && <LinkButton to={`/learn/${data.subject.slug}/${first.slug}`} className="shrink-0">{done ? 'Continue learning' : 'Start learning'}</LinkButton>}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
          <span>{data.topics.length} topics</span>
          <span>about {Math.round(totalMin / 60)} h of study</span>
          <span className="flex flex-1 items-center gap-3 min-w-48"><ProgressBar value={(100 * done) / Math.max(1, data.topics.length)} className="flex-1" /> {done} done</span>
        </div>
      </Card>

      <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Filter by level">
        {(['all', ...LEVELS] as const).map((l) => (
          <button key={l} role="tab" aria-selected={filter === l} onClick={() => setFilter(l)}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${filter === l ? 'bg-primary text-on-primary' : 'bg-surface text-muted border border-border hover:text-text'}`}>
            {l === 'all' ? 'All levels' : levelLabel(l)}
          </button>
        ))}
      </div>

      {shown.map((lvl) => {
        const topics = data.topics.filter((t) => t.level === lvl)
        if (!topics.length) return null
        return (
          <section key={lvl}>
            <h2 className="mb-2 flex items-center gap-2 font-semibold"><Badge tone={levelTone[lvl]}>{levelLabel(lvl)}</Badge><span className="text-sm text-muted">{topics.length} topics</span></h2>
            <Card className="divide-y divide-border">
              {topics.map((t) => (
                <Link key={t.id} to={`/learn/${data.subject.slug}/${t.slug}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2 first:rounded-t-2xl last:rounded-b-2xl">
                  {t.completed ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Completed" /> : <Circle className="size-5 shrink-0 text-border" aria-label="Not completed" />}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{t.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" />{t.estMinutes} min</span>
                      {t.lessonId && <span className="inline-flex items-center gap-1 text-primary"><PlayCircle className="size-3" />Animated lesson</span>}
                      {t.hasNotes && <span className="inline-flex items-center gap-1"><FileText className="size-3" />Notes</span>}
                      {t.questionCount > 0 && <span>{t.questionCount} practice Qs</span>}
                    </div>
                  </div>
                  {t.accuracy !== null && <Badge tone={t.accuracy >= 70 ? 'success' : 'danger'}>{t.accuracy}%</Badge>}
                </Link>
              ))}
            </Card>
          </section>
        )
      })}
    </div>
  )
}
