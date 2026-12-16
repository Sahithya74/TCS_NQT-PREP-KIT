import { ArrowRight, CheckCircle2, Flame, PlayCircle, Target, Timer, TrendingDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Mascot } from '../components/Mascot'
import { ModuleGrid } from '../components/ModuleGrid'
import { Badge, levelTone } from '../components/ui/Badge'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar, ProgressRing } from '../components/ui/Progress'
import { ErrorState, Skeleton } from '../components/ui/States'
import { levelLabel } from '../lib/modules'
import type { LessonListItem, Subject, Summary } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Stat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: ReactNode; sub?: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>
      <div>
        <div className="text-xl font-bold leading-tight">{value}</div>
        <div className="text-xs text-muted">{label}{sub ? ` · ${sub}` : ''}</div>
      </div>
    </Card>
  )
}

export default function Dashboard() {
  const user = useAuth((s) => s.user)
  const subjects = useFetch<{ subjects: Subject[] }>('/subjects')
  const lessons = useFetch<{ lessons: LessonListItem[] }>('/lessons')
  const summary = useFetch<Summary>(user ? '/me/summary' : null)
  const s = summary.data

  const totalTopics = subjects.data?.subjects.reduce((a, x) => a + x.topicCount, 0) ?? 0
  const recommended = (lessons.data?.lessons ?? []).filter((l) => !l.completed).slice(0, 3)
  const goalPct = s ? (100 * s.todayMinutes) / Math.max(1, s.dailyGoal) : 0

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-5 overflow-hidden rounded-3xl bg-gradient-to-br from-primary-soft via-surface to-accent-soft p-6 sm:flex-row sm:items-center">
        <Mascot size={92} mood={s?.streak ? 'excited' : 'happy'} className="shrink-0" />
        <div className="flex-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{greeting()}, {user ? user.name.split(' ')[0] : 'there'}!</h1>
          <p className="mt-1 text-muted">
            {user
              ? s?.continueLearning.length ? 'Pick up where you left off. Small steps every day add up.' : 'Ready for a quick lesson? Each one takes about 3 minutes.'
              : "You're exploring as a guest. Lessons and practice are open; sign up to save your progress."}
          </p>
          {!user && <div className="mt-3 flex gap-2"><LinkButton to="/signup">Sign up free</LinkButton><LinkButton to="/login" variant="secondary">Log in</LinkButton></div>}
        </div>
        {user && s && (
          <div className="flex items-center gap-3 self-start rounded-2xl bg-surface/80 p-3 sm:self-auto">
            <ProgressRing value={goalPct} size={84} stroke={8} label="today" />
            <div className="text-sm">
              <div className="font-semibold">Daily goal</div>
              <div className="text-muted">{s.todayMinutes} / {s.dailyGoal} min</div>
            </div>
          </div>
        )}
      </section>

      {user && (summary.loading && !s ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[74px]" />)}</div>
      ) : summary.error ? <ErrorState message={summary.error} onRetry={summary.reload} /> : s && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={<Flame className="size-5" />} label="Day streak" value={s.streak} />
          <Stat icon={<CheckCircle2 className="size-5" />} label="Lessons completed" value={`${s.lessonsCompleted}/${s.totalLessons}`} />
          <Stat icon={<Target className="size-5" />} label="Questions practised" value={s.questionsAttempted} />
          <Stat icon={<Timer className="size-5" />} label="Average accuracy" value={s.accuracy === null ? '—' : `${s.accuracy}%`} />
        </section>
      ))}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 text-lg font-semibold">{s?.continueLearning.length ? 'Continue learning' : 'Recommended micro-lessons'}</h2>
          <div className="space-y-3">
            {s?.continueLearning.map((c) => (
              <Card key={c.lessonId} className="flex items-center gap-4 p-4">
                <PlayCircle className="size-9 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{c.title}</div>
                  <div className="text-xs text-muted">{c.subjectTitle} · scene {Math.min(c.lastScene + 1, c.totalScenes)} of {c.totalScenes}</div>
                  <ProgressBar value={(100 * c.lastScene) / Math.max(1, c.totalScenes)} className="mt-2" />
                </div>
                <LinkButton to={`/lesson/${c.lessonId}`} variant="secondary">Resume</LinkButton>
              </Card>
            ))}
            {!s?.continueLearning.length && (lessons.loading ? <Skeleton className="h-20" /> : recommended.length ? recommended.map((l) => (
              <Link key={l.id} to={`/lesson/${l.id}`} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-primary/40">
                <PlayCircle className="size-9 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{l.title}</div>
                  <div className="text-xs text-muted">{l.subjectTitle} · {Math.round(l.durationSec / 60)} min</div>
                </div>
                <Badge tone={levelTone[l.level]}>{levelLabel(l.level)}</Badge>
              </Link>
            )) : (
              <Card className="p-5 text-sm text-muted">Micro-lessons will appear here once lesson content is loaded. Meanwhile, explore the syllabus below.</Card>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="mb-3 text-lg font-semibold">Needs attention</h2>
            <Card className="p-4">
              {s?.weakTopics.length ? (
                <ul className="space-y-3">
                  {s.weakTopics.map((w) => (
                    <li key={w.subjectSlug + w.topicSlug} className="flex items-center gap-3">
                      <TrendingDown className="size-4 shrink-0 text-danger" />
                      <Link to={`/learn/${w.subjectSlug}/${w.topicSlug}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:text-primary">{w.title}</Link>
                      <Badge tone="danger">{w.accuracy}%</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No weak topics yet. Practise a few questions and we'll point out where to focus.</p>
              )}
            </Card>
          </div>
          <div>
            <h2 className="mb-3 text-lg font-semibold">Mock tests</h2>
            <Card className="p-4">
              <div className="font-semibold">Full NQT practice mock</div>
              <p className="mt-1 text-sm text-muted">Timed, section-wise, built on the published pattern. Original practice questions.</p>
              <Link to="/tests" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Open Test Centre <ArrowRight className="size-4" /></Link>
            </Card>
          </div>
        </section>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-semibold">Your study modules</h2>
          {totalTopics > 0 && <span className="text-sm text-muted">{totalTopics} topics in the syllabus</span>}
        </div>
        {subjects.error ? <ErrorState message={subjects.error} onRetry={subjects.reload} /> : <ModuleGrid subjects={subjects.data?.subjects} />}
      </section>
    </div>
  )
}
