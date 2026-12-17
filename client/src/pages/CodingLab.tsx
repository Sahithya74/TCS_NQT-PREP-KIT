import { CheckCircle2, Circle, CircleDot, Info } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, levelTone } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import { useFetch } from '../lib/useFetch'

interface Problem { id: number; slug: string; title: string; difficulty: 'easy' | 'medium' | 'hard'; tags: string[]; solved: boolean; attempted: boolean }

export default function CodingLab() {
  const { data, error, loading, reload } = useFetch<{ problems: Problem[] }>('/coding/problems')
  const config = useFetch<{ serverExecution: boolean }>('/coding/config')
  const [diff, setDiff] = useState('all')
  const [tag, setTag] = useState('')
  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Could not load'} onRetry={reload} />
  const tags = [...new Set(data.problems.flatMap((p) => p.tags))].sort()
  const shown = data.problems.filter((p) => (diff === 'all' || p.difficulty === diff) && (!tag || p.tags.includes(tag)))
  const solved = data.problems.filter((p) => p.solved).length

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Coding Lab</h1>
          <p className="mt-1 text-muted">Original practice problems with hints and explained solutions. {solved}/{data.problems.length} solved.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={diff} onChange={(e) => setDiff(e.target.value)} className="h-10 rounded-xl border border-border bg-surface px-3 text-sm" aria-label="Difficulty">
            <option value="all">All levels</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="h-10 rounded-xl border border-border bg-surface px-3 text-sm" aria-label="Topic tag">
            <option value="">All topics</option>{tags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </header>

      <p className="flex gap-2 rounded-xl bg-accent-soft p-3 text-sm text-accent">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>Python code runs inside your browser (sandboxed, nothing runs on our server).{' '}
          {config.data?.serverExecution ? 'Java, C and C++ run in an isolated sandbox.' : 'Java, C and C++ are not executed on this installation. Write your solution, then compare it with the reference approach.'}</span>
      </p>

      {shown.length ? (
        <Card className="divide-y divide-border">
          {shown.map((p) => (
            <Link key={p.id} to={`/coding/${p.slug}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2 first:rounded-t-2xl last:rounded-b-2xl">
              {p.solved ? <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Solved" /> : p.attempted ? <CircleDot className="size-5 shrink-0 text-warning" aria-label="Attempted" /> : <Circle className="size-5 shrink-0 text-border" aria-label="Not attempted" />}
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.title}</div>
                <div className="mt-0.5 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="text-xs text-muted">#{t}</span>)}</div>
              </div>
              <Badge tone={levelTone[p.difficulty]}>{p.difficulty}</Badge>
            </Link>
          ))}
        </Card>
      ) : <Card className="p-6"><EmptyState title="No problems match these filters" /></Card>}
    </div>
  )
}
