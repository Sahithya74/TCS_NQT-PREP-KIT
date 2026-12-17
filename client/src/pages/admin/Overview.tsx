import { Card } from '../../components/ui/Card'
import { ProgressBar } from '../../components/ui/Progress'
import { ErrorState, Spinner } from '../../components/ui/States'
import { useFetch } from '../../lib/useFetch'

interface OverviewData {
  counts: Record<'students' | 'activeWeek' | 'subjects' | 'topics' | 'topicsWithNotes' | 'lessons' | 'questions' | 'adminQuestions' | 'attempts' | 'accuracy' | 'testsTaken', number>
  hardestTopics: { id: number; title: string; subjectTitle: string; attempts: number; accuracy: number; students: number }[]
  coverage: { title: string; topics: number; withNotes: number; withLesson: number; withQuestions: number }[]
}

function Tile({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
      {sub && <div className="text-[11px] text-muted/80">{sub}</div>}
    </Card>
  )
}

export default function AdminOverview() {
  const { data, error, loading, reload } = useFetch<OverviewData>('/admin/overview')
  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Could not load'} onRetry={reload} />
  const c = data.counts
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Students" value={c.students} sub={`${c.activeWeek} active this week`} />
        <Tile label="Topics" value={c.topics} sub={`${c.topicsWithNotes} with notes`} />
        <Tile label="Micro-lessons" value={c.lessons} />
        <Tile label="Questions" value={c.questions} sub={`${c.adminQuestions} added in admin`} />
        <Tile label="Answers submitted" value={c.attempts} sub={c.attempts ? `${c.accuracy}% correct` : undefined} />
        <Tile label="Tests taken" value={c.testsTaken} />
      </section>

      <Card className="p-5">
        <h2 className="font-semibold">Content coverage</h2>
        <p className="mb-3 text-xs text-muted">Share of topics in each section that have notes, a micro-lesson, and at least 4 practice questions.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left text-xs text-muted"><th className="pb-2 font-medium">Section</th><th className="pb-2 font-medium">Notes</th><th className="pb-2 font-medium">Lessons</th><th className="pb-2 font-medium">Questions</th></tr></thead>
            <tbody>
              {data.coverage.map((s) => (
                <tr key={s.title} className="border-t border-border">
                  <td className="py-2.5 pr-4 font-medium">{s.title}</td>
                  {[s.withNotes, s.withLesson, s.withQuestions].map((n, i) => (
                    <td key={i} className="py-2.5 pr-4">
                      <div className="flex items-center gap-2"><ProgressBar value={(100 * n) / s.topics} className="w-24" /><span className="text-xs tabular-nums text-muted">{n}/{s.topics}</span></div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold">Topics students find hardest</h2>
        <p className="mb-3 text-xs text-muted">Lowest accuracy across all students, topics with at least 5 answers.</p>
        {data.hardestTopics.length ? (
          <ul className="divide-y divide-border">
            {data.hardestTopics.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><div className="truncate font-medium">{t.title}</div><div className="text-xs text-muted">{t.subjectTitle} · {t.attempts} answers from {t.students} student{t.students === 1 ? '' : 's'}</div></div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{t.accuracy}%</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">Not enough answers yet.</p>}
      </Card>
    </div>
  )
}
