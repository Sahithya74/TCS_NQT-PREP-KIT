import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Card } from '../../components/ui/Card'
import { ErrorState, Spinner } from '../../components/ui/States'
import { useFetch } from '../../lib/useFetch'
import { inputCls, Pager } from './shared'

interface Student { id: number; name: string; email: string; joinedAt: string; lastActive: string | null; minutes: number; questions: number; accuracy: number | null; lessonsDone: number; tests: number }

export default function AdminStudents() {
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => { const t = setTimeout(() => { setQ(search.trim()); setPage(1) }, 300); return () => clearTimeout(t) }, [search])
  const { data, error, loading, reload } = useFetch<{ students: Student[]; total: number; page: number; pageSize: number }>(
    `/admin/students?page=${page}${q ? `&search=${encodeURIComponent(q)}` : ''}`)
  const date = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—')

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold">Students</h2><p className="text-xs text-muted">Read-only progress summary. Passwords are never shown.</p></div>
        <label className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" aria-label="Search students" className={`${inputCls} h-10 pl-9`} />
        </label>
      </div>
      {loading && !data ? <Spinner /> : error || !data ? <ErrorState message={error ?? 'Could not load'} onRetry={reload} /> : data.students.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="text-left text-xs text-muted">{['Student', 'Joined', 'Last active', 'Study time', 'Questions', 'Accuracy', 'Lessons', 'Tests'].map((h) => <th key={h} className="pb-2 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody className="tabular-nums">
                {data.students.map((s) => (
                  <tr key={s.id} className="border-t border-border">
                    <td className="py-2.5 pr-3"><div className="font-medium">{s.name}</div><div className="text-xs text-muted">{s.email}</div></td>
                    <td className="pr-3">{date(s.joinedAt)}</td>
                    <td className="pr-3">{date(s.lastActive)}</td>
                    <td className="pr-3">{s.minutes} min</td>
                    <td className="pr-3">{s.questions}</td>
                    <td className="pr-3">{s.accuracy === null ? '—' : `${s.accuracy}%`}</td>
                    <td className="pr-3">{s.lessonsDone}</td>
                    <td>{s.tests}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </>
      ) : <p className="text-sm text-muted">No students found.</p>}
    </Card>
  )
}
