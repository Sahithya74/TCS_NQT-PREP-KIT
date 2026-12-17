import { BookOpen, FileText, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ErrorState, Spinner } from '../../components/ui/States'
import { api, ApiError, type Issue } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { inputCls, Label, Notice, Select, SourceBadge, TextArea } from './shared'

interface AdminSubject { id: number; slug: string; title: string; section: string; description: string | null; source: 'seed' | 'admin'; topicCount: number }
interface AdminTopic { id: number; slug: string; title: string; level: string; estMinutes: number; source: 'seed' | 'admin'; hasNotes: boolean; lessonId: number | null; questionCount: number }
interface TopicFull { id: number; subjectId: number; slug: string; title: string; level: string; estMinutes: number; notes: unknown; source: 'seed' | 'admin'; subjectTitle: string }
type Msg = { ok: boolean; text: string; issues?: Issue[] } | null

const NOTES_TEMPLATE = {
  intro: 'One or two sentences: what this topic is and why it appears in the exam.',
  prerequisites: ['Topic the student should know first'],
  concept: 'The core idea in plain words.',
  definitions: [{ term: 'Term', meaning: 'Short meaning' }],
  formulas: ['Formula = with variables explained'],
  examples: [{ q: 'A short original example question', steps: ['Step 1', 'Step 2'], answer: 'Answer' }],
  applications: ['Where this idea is used'],
  mistakes: ['A common mistake and how to avoid it'],
  recap: ['Key point 1', 'Key point 2'],
}

const errMsg = (e: unknown, fallback: string): Msg => ({ ok: false, text: e instanceof ApiError && e.issues.length ? 'Please fix these problems' : (e as Error).message || fallback, issues: e instanceof ApiError ? e.issues : [] })

function SubjectForm({ subject, onSaved }: { subject: AdminSubject; onSaved: () => void }) {
  const [title, setTitle] = useState(subject.title)
  const [description, setDescription] = useState(subject.description ?? '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  const save = async () => {
    setSaving(true); setMsg(null)
    try { await api(`/admin/subjects/${subject.id}`, { method: 'PATCH', json: { title, description } }); setMsg({ ok: true, text: 'Subject saved' }); onSaved() }
    catch (e) { setMsg(errMsg(e, 'Could not save')) } finally { setSaving(false) }
  }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Label text="Subject title"><input className={`${inputCls} h-10`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></Label>
        <Button variant="secondary" className="h-10" loading={saving} onClick={save} disabled={title.trim().length < 2}>Save subject</Button>
      </div>
      <Label text="Description"><TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} /></Label>
      {msg && <Notice {...msg} />}
    </div>
  )
}

function TopicEditor({ topicId, subjectId, onDone }: { topicId: number | 'new'; subjectId: number; onDone: () => void }) {
  const isNew = topicId === 'new'
  const existing = useFetch<{ topic: TopicFull }>(isNew ? null : `/admin/topics/${topicId}`)
  const [title, setTitle] = useState('')
  const [level, setLevel] = useState('beginner')
  const [estMinutes, setEst] = useState(10)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)

  useEffect(() => {
    const t = existing.data?.topic
    if (!t) return
    setTitle(t.title); setLevel(t.level); setEst(t.estMinutes)
    setNotes(t.notes ? JSON.stringify(t.notes, null, 2) : '')
    setMsg(null)
  }, [existing.data])

  const save = async () => {
    setMsg(null)
    let parsed: unknown = null
    if (notes.trim()) {
      try { parsed = JSON.parse(notes) } catch (e) { return setMsg({ ok: false, text: `Notes are not valid JSON: ${(e as Error).message}` }) }
    }
    setSaving(true)
    try {
      const body = { title: title.trim(), level, estMinutes, notes: parsed }
      if (isNew) await api('/admin/topics', { json: { ...body, subjectId } })
      else await api(`/admin/topics/${topicId}`, { method: 'PUT', json: body })
      setMsg({ ok: true, text: isNew ? 'Topic created' : 'Topic saved' })
      onDone()
    } catch (e) { setMsg(errMsg(e, 'Could not save')) } finally { setSaving(false) }
  }

  if (!isNew && existing.loading && !existing.data) return <Spinner />
  if (!isNew && existing.error) return <ErrorState message={existing.error} onRetry={existing.reload} />
  const t = existing.data?.topic

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{isNew ? 'New topic' : `Edit: ${t?.title}`}</h3>
        {t && <SourceBadge source={t.source} />}
      </div>
      <Label text="Title" hint={isNew ? 'The URL slug is made from the title and cannot change later.' : `URL slug: ${t?.slug} (fixed)`}>
        <input className={`${inputCls} h-10`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label text="Level">
          <Select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
          </Select>
        </Label>
        <Label text="Study time (minutes)"><input type="number" min={1} max={240} className={`${inputCls} h-10`} value={estMinutes} onChange={(e) => setEst(Number(e.target.value))} /></Label>
      </div>
      <Label text="Short notes (JSON)" hint="Keys: intro (required), prerequisites, concept, definitions, formulas, examples, applications, mistakes, recap. Leave empty for no notes.">
        <TextArea mono rows={14} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder='{ "intro": "…" }' />
      </Label>
      <div className="flex flex-wrap gap-2">
        <Button loading={saving} onClick={save} disabled={title.trim().length < 2}>{isNew ? 'Create topic' : 'Save topic'}</Button>
        {!notes.trim() && <Button variant="secondary" onClick={() => setNotes(JSON.stringify(NOTES_TEMPLATE, null, 2))}><FileText className="size-4" />Insert notes template</Button>}
      </div>
      {msg && <Notice {...msg} />}
    </div>
  )
}

export default function AdminSyllabus() {
  const subjects = useFetch<{ subjects: AdminSubject[] }>('/admin/subjects')
  const [subjectId, setSubjectId] = useState<number | null>(null)
  const sid = subjectId ?? subjects.data?.subjects[0]?.id ?? null
  const topics = useFetch<{ topics: AdminTopic[] }>(sid ? `/admin/subjects/${sid}/topics` : null)
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [msg, setMsg] = useState<Msg>(null)

  if (subjects.loading && !subjects.data) return <Spinner />
  if (subjects.error || !subjects.data) return <ErrorState message={subjects.error ?? 'Could not load'} onRetry={subjects.reload} />
  const subject = subjects.data.subjects.find((s) => s.id === sid)

  const remove = async (t: AdminTopic) => {
    if (!confirm(`Delete topic “${t.title}”?`)) return
    try { await api(`/admin/topics/${t.id}`, { method: 'DELETE' }); topics.reload(); setMsg(null) }
    catch (e) { setMsg(errMsg(e, 'Could not delete')) }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_1fr]">
      <Card className="h-fit p-2">
        <nav aria-label="Subjects" className="flex gap-1 overflow-x-auto lg:flex-col">
          {subjects.data.subjects.map((s) => (
            <button key={s.id} onClick={() => { setSubjectId(s.id); setEditing(null); setMsg(null) }} aria-current={s.id === sid}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition lg:whitespace-normal ${s.id === sid ? 'bg-primary-soft font-semibold text-primary' : 'text-muted hover:bg-surface-2 hover:text-text'}`}>
              {s.title} <span className="text-xs opacity-70">({s.topicCount})</span>
            </button>
          ))}
        </nav>
      </Card>

      <div className="min-w-0 space-y-4">
        {subject && <Card className="p-5"><SubjectForm key={subject.id} subject={subject} onSaved={subjects.reload} /></Card>}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold">Topics</h2>
              <Button variant="secondary" className="h-9 px-3" onClick={() => setEditing('new')}><Plus className="size-4" />Add topic</Button>
            </div>
            {msg && <div className="mb-3"><Notice {...msg} /></div>}
            {topics.loading && !topics.data ? <Spinner /> : topics.error ? <ErrorState message={topics.error} onRetry={topics.reload} /> : (
              <ul className="divide-y divide-border">
                {topics.data?.topics.map((t) => (
                  <li key={t.id} className={`flex items-center gap-2 py-2 ${editing === t.id ? 'bg-primary-soft/40' : ''}`}>
                    <button onClick={() => setEditing(t.id)} className="min-w-0 flex-1 text-left">
                      <div className="truncate text-sm font-medium hover:text-primary">{t.title}</div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                        <span className="capitalize">{t.level}</span>·<span className={t.hasNotes ? '' : 'text-warning'}>{t.hasNotes ? 'notes' : 'no notes'}</span>·<span>{t.questionCount} Qs</span>
                        {t.lessonId && <><span>·</span><BookOpen className="inline size-3" /><span>lesson</span></>}
                      </div>
                    </button>
                    <SourceBadge source={t.source} />
                    <Link to={`/learn/${subject?.slug}/${t.slug}`} className="rounded px-1.5 text-xs text-muted hover:text-primary" target="_blank">View</Link>
                    {t.source === 'admin' && (
                      <button onClick={() => remove(t)} className="rounded p-1.5 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete ${t.title}`}><Trash2 className="size-4" /></button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="h-fit p-5">
            {editing !== null && sid ? (
              <TopicEditor key={`${sid}-${editing}`} topicId={editing} subjectId={sid} onDone={() => { topics.reload(); subjects.reload() }} />
            ) : <p className="text-sm text-muted">Pick a topic to edit its title, level and short notes, or add a new topic.</p>}
          </Card>
        </div>
      </div>
    </div>
  )
}
