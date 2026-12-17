import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ErrorState, Spinner } from '../../components/ui/States'
import { api, ApiError, type Issue } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { Notice, SourceBadge, TextArea } from './shared'

interface AdminLesson { id: number; title: string; source: 'seed' | 'admin'; durationSec: number; topicId: number; topicTitle: string; subjectTitle: string; scenes: number; completions: number }
type Msg = { ok: boolean; text: string; issues?: Issue[] } | null

const NEW_LESSON = {
  subject: 'numerical-ability',
  topic: 'profit-and-loss',
  title: 'Profit and loss in three ideas',
  summary: 'One short sentence that tells the student what they will learn.',
  durationSec: 150,
  scenes: [
    {
      type: 'explain', heading: 'The big idea', big: 'Profit = SP − CP', mood: 'happy',
      narration: ['Each narration item is one caption.', 'Points with "at": 1 appear when the second caption starts.'],
      points: [{ text: 'Cost price (CP): what you paid', at: 0 }, { text: 'Selling price (SP): what you sold for', at: 1 }],
    },
    {
      type: 'checkpoint', question: 'You buy a pen for ₹40 and sell it for ₹50. What is the profit?',
      options: ['₹5', '₹10', '₹90'], answer: 1, explanation: 'Profit = SP − CP = 50 − 40 = ₹10.',
      narration: ['Quick check before we move on.'],
    },
  ],
}

export default function AdminLessons() {
  const list = useFetch<{ lessons: AdminLesson[] }>('/admin/lessons')
  const [selected, setSelected] = useState<number | 'new' | null>(null)
  const loaded = useFetch<{ lesson: unknown }>(typeof selected === 'number' ? `/admin/lessons/${selected}` : null)
  const [text, setText] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  const [busy, setBusy] = useState<'validate' | 'save' | 'delete' | null>(null)
  const [savedId, setSavedId] = useState<number | null>(null)

  useEffect(() => {
    if (selected === 'new') { setText(JSON.stringify(NEW_LESSON, null, 2)); setMsg(null); setSavedId(null) }
  }, [selected])
  useEffect(() => {
    if (loaded.data && typeof selected === 'number') { setText(JSON.stringify(loaded.data.lesson, null, 2)); setMsg(null); setSavedId(selected) }
  }, [loaded.data, selected])

  const parseText = (): unknown | undefined => {
    try { return JSON.parse(text) } catch (e) { setMsg({ ok: false, text: `Not valid JSON: ${(e as Error).message}` }); return undefined }
  }
  const validate = async () => {
    const body = parseText(); if (body === undefined) return
    setBusy('validate')
    try {
      const r = await api<{ ok: boolean; scenes?: number; segments?: number; issues?: Issue[] }>('/admin/lessons/validate', { json: body })
      setMsg(r.ok ? { ok: true, text: `Looks good: ${r.scenes} scenes, ${r.segments} captions` } : { ok: false, text: 'Please fix these problems', issues: r.issues })
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) } finally { setBusy(null) }
  }
  const save = async () => {
    const body = parseText(); if (body === undefined) return
    setBusy('save')
    try {
      const r = await api<{ id: number }>('/admin/lessons', { method: 'PUT', json: body })
      setSavedId(r.id)
      setMsg({ ok: true, text: 'Lesson saved. Students see the new version right away.' })
      list.reload()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError && e.issues.length ? 'Please fix these problems' : (e as Error).message, issues: e instanceof ApiError ? e.issues : [] })
    } finally { setBusy(null) }
  }
  const remove = async () => {
    if (typeof selected !== 'number' || !confirm('Delete this lesson? Student progress on it is removed too.')) return
    setBusy('delete')
    try { await api(`/admin/lessons/${selected}`, { method: 'DELETE' }); setSelected(null); setText(''); list.reload() }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }) } finally { setBusy(null) }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
      <Card className="h-fit p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Micro-lessons</h2>
          <Button variant="secondary" className="h-9 px-3" onClick={() => setSelected('new')}><Plus className="size-4" />New</Button>
        </div>
        {list.loading && !list.data ? <Spinner /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : (
          <ul className="space-y-1">
            {list.data?.lessons.map((l) => (
              <li key={l.id}>
                <button onClick={() => setSelected(l.id)} aria-current={selected === l.id}
                  className={`w-full rounded-lg px-3 py-2 text-left transition ${selected === l.id ? 'bg-primary-soft' : 'hover:bg-surface-2'}`}>
                  <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{l.title}</span><SourceBadge source={l.source} /></div>
                  <div className="text-[11px] text-muted">{l.subjectTitle} · {l.topicTitle} · {l.scenes} scenes · {l.completions} completed</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="min-w-0 p-5">
        {selected === null ? (
          <div className="space-y-2 text-sm text-muted">
            <p>Pick a lesson to edit, or start a new one. Lessons are JSON: 2–10 short scenes, each with 1–8 one-line narration captions.</p>
            <p>Scene types: <code>explain</code>, <code>formula</code>, <code>example</code>, <code>code</code>, <code>visual</code>, <code>checkpoint</code>. A topic has at most one lesson, so saving a lesson for a topic that already has one replaces it.</p>
          </div>
        ) : selected !== 'new' && loaded.loading && !loaded.data ? <Spinner /> : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{selected === 'new' ? 'New lesson' : 'Edit lesson'}</h2>
              {savedId && <Link to={`/lesson/${savedId}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-primary">Preview <ExternalLink className="size-3.5" /></Link>}
            </div>
            <TextArea mono rows={26} value={text} onChange={(e) => setText(e.target.value)} aria-label="Lesson JSON" />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" loading={busy === 'validate'} onClick={validate}>Validate</Button>
              <Button loading={busy === 'save'} onClick={save}>Save lesson</Button>
              {typeof selected === 'number' && <Button variant="ghost" className="text-danger" loading={busy === 'delete'} onClick={remove}><Trash2 className="size-4" />Delete</Button>}
            </div>
            {msg && <Notice {...msg} />}
          </div>
        )}
      </Card>
    </div>
  )
}
