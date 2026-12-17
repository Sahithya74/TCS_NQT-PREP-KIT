import { Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ErrorState, Spinner } from '../../components/ui/States'
import { api, ApiError, type Issue } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { inputCls, Label, Notice, Pager, Select, SourceBadge, TextArea } from './shared'

type QType = 'mcq' | 'numeric' | 'fill' | 'match' | 'output' | 'logic'
interface Row { id: number; type: QType; difficulty: string; source: 'seed' | 'admin'; statement: string; topicTitle: string; subjectTitle: string; attempts: number; accuracy: number | null }
interface Full { id: number; topicId: number; subjectId: number; type: QType; difficulty: string; statement: string; code: string | null; answer: string; explanation: string; options: string[]; source: 'seed' | 'admin' }
interface Subject { id: number; title: string }
interface Topic { id: number; title: string }
type Msg = { ok: boolean; text: string; issues?: Issue[] } | null

const TYPES: { v: QType; label: string }[] = [
  { v: 'mcq', label: 'Multiple choice' }, { v: 'logic', label: 'Logic (multiple choice)' }, { v: 'numeric', label: 'Numeric answer' },
  { v: 'fill', label: 'Fill in the blank' }, { v: 'output', label: 'Predict the output' }, { v: 'match', label: 'Match the pairs' },
]
const hasChoices = (t: QType) => t === 'mcq' || t === 'logic'

function useTopics(subjectId: number | null) {
  return useFetch<{ topics: Topic[] }>(subjectId ? `/admin/subjects/${subjectId}/topics` : null)
}

function QuestionForm({ id, subjects, defaults, onSaved, onClose }: {
  id: number | 'new'; subjects: Subject[]; defaults: { subjectId: number | null; topicId: number | null }; onSaved: () => void; onClose: () => void
}) {
  const existing = useFetch<{ question: Full }>(id === 'new' ? null : `/admin/questions/${id}`)
  const [subjectId, setSubjectId] = useState<number | null>(defaults.subjectId ?? subjects[0]?.id ?? null)
  const [topicId, setTopicId] = useState<number | null>(defaults.topicId)
  const [type, setType] = useState<QType>('mcq')
  const [difficulty, setDifficulty] = useState('easy')
  const [statement, setStatement] = useState('')
  const [code, setCode] = useState('')
  const [options, setOptions] = useState<string[]>(['', '', '', ''])
  const [pairs, setPairs] = useState<[string, string][]>([['', ''], ['', ''], ['', '']])
  const [answer, setAnswer] = useState('0')
  const [explanation, setExplanation] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  const topics = useTopics(subjectId)

  useEffect(() => {
    const q = existing.data?.question
    if (!q) return
    setSubjectId(q.subjectId); setTopicId(q.topicId); setType(q.type); setDifficulty(q.difficulty)
    setStatement(q.statement); setCode(q.code ?? ''); setExplanation(q.explanation); setAnswer(q.answer)
    if (q.type === 'match') setPairs(q.options.map((o) => { const i = o.indexOf('=>'); return [o.slice(0, i).trim(), o.slice(i + 2).trim()] }))
    else setOptions(q.options.length ? q.options : ['', '', '', ''])
  }, [existing.data])

  // Keep the topic valid for the chosen subject.
  useEffect(() => {
    const list = topics.data?.topics
    if (list && !list.some((t) => t.id === topicId)) setTopicId(list[0]?.id ?? null)
  }, [topics.data, topicId])

  // Keep the "correct" radio on the same option when an earlier one is removed.
  const removeOption = (i: number) => {
    const a = Number(answer)
    setOptions(options.filter((_, j) => j !== i))
    setAnswer(String(a === i ? 0 : a > i ? a - 1 : a))
  }

  const changeType = (t: QType) => {
    setType(t)
    if (hasChoices(t)) setAnswer((a) => (/^\d+$/.test(a) ? a : '0'))
    else if (t === 'match') setAnswer('pairs')
    // An option index or "pairs" is meaningless for typed answers, so start empty.
    else if (hasChoices(type) || type === 'match') setAnswer('')
  }

  const save = async () => {
    if (!topicId) return setMsg({ ok: false, text: 'Pick a topic' })
    const body = {
      topicId, type, difficulty, statement, code: code.trim() ? code : null, explanation,
      options: type === 'match' ? pairs.filter(([l, r]) => l.trim() || r.trim()).map(([l, r]) => `${l.trim()} => ${r.trim()}`)
        : hasChoices(type) ? options.map((o) => o.trim()).filter(Boolean) : [],
      answer: type === 'match' ? 'pairs' : answer,
    }
    setSaving(true); setMsg(null)
    try {
      if (id === 'new') await api('/admin/questions', { json: body }); else await api(`/admin/questions/${id}`, { method: 'PUT', json: body })
      setMsg({ ok: true, text: id === 'new' ? 'Question added' : 'Question saved' })
      onSaved()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError && e.issues.length ? 'Please fix these problems' : (e as Error).message, issues: e instanceof ApiError ? e.issues : [] })
    } finally { setSaving(false) }
  }

  if (id !== 'new' && existing.loading && !existing.data) return <Spinner />
  if (existing.error) return <ErrorState message={existing.error} onRetry={existing.reload} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold">{id === 'new' ? 'New question' : `Edit question #${id}`}{existing.data && <SourceBadge source={existing.data.question.source} />}</h3>
        <button onClick={onClose} className="rounded p-1 text-muted hover:bg-surface-2" aria-label="Close editor"><X className="size-5" /></button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Label text="Subject"><Select value={subjectId ?? ''} onChange={(e) => setSubjectId(Number(e.target.value))}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select></Label>
        <Label text="Topic"><Select value={topicId ?? ''} onChange={(e) => setTopicId(Number(e.target.value))}>{topics.data?.topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select></Label>
        <Label text="Type"><Select value={type} onChange={(e) => changeType(e.target.value as QType)}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}</Select></Label>
        <Label text="Difficulty"><Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></Select></Label>
      </div>
      <Label text="Question"><TextArea rows={3} value={statement} onChange={(e) => setStatement(e.target.value)} maxLength={4000} /></Label>
      <Label text="Code (optional)" hint="Shown in a code block, e.g. for output-prediction questions."><TextArea mono rows={code ? 5 : 2} value={code} onChange={(e) => setCode(e.target.value)} /></Label>

      {hasChoices(type) && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Options <span className="font-normal text-muted">(select the correct one)</span></legend>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" checked={answer === String(i)} onChange={() => setAnswer(String(i))} aria-label={`Option ${i + 1} is correct`} className="size-4 accent-[var(--primary)]" />
              <input className={`${inputCls} h-10`} value={o} placeholder={`Option ${i + 1}`} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} maxLength={300} />
              {options.length > 2 && <button type="button" onClick={() => removeOption(i)} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Remove option ${i + 1}`}><X className="size-4" /></button>}
            </div>
          ))}
          {options.length < 6 && <button type="button" onClick={() => setOptions([...options, ''])} className="text-sm font-medium text-primary">+ Add option</button>}
        </fieldset>
      )}
      {type === 'match' && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Pairs <span className="font-normal text-muted">(the right column is shuffled for students)</span></legend>
          {pairs.map(([l, r], i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
              <input className={`${inputCls} h-10`} value={l} placeholder="Left" onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} />
              <span className="text-muted">→</span>
              <input className={`${inputCls} h-10`} value={r} placeholder="Right" onChange={(e) => setPairs(pairs.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} />
              <button type="button" disabled={pairs.length <= 2} onClick={() => setPairs(pairs.filter((_, j) => j !== i))} className="rounded p-1.5 text-muted hover:text-danger disabled:opacity-30" aria-label={`Remove pair ${i + 1}`}><X className="size-4" /></button>
            </div>
          ))}
          {pairs.length < 8 && <button type="button" onClick={() => setPairs([...pairs, ['', '']])} className="text-sm font-medium text-primary">+ Add pair</button>}
        </fieldset>
      )}
      {type === 'numeric' && <Label text="Correct answer" hint="A number. Small rounding differences are accepted."><input inputMode="decimal" className={`${inputCls} h-10`} value={answer} onChange={(e) => setAnswer(e.target.value)} /></Label>}
      {(type === 'fill' || type === 'output') && <Label text="Accepted answers" hint="Separate alternatives with || (case and extra spaces are ignored)."><input className={`${inputCls} h-10 font-mono`} value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={255} /></Label>}

      <Label text="Explanation" hint="Shown after the student answers. Explain the method, not just the answer."><TextArea rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} maxLength={4000} /></Label>
      <Button loading={saving} onClick={save}>{id === 'new' ? 'Add question' : 'Save question'}</Button>
      {msg && <Notice {...msg} />}
    </div>
  )
}

export default function AdminQuestions() {
  const subjects = useFetch<{ subjects: Subject[] }>('/admin/subjects')
  const [subjectId, setSubjectId] = useState<number | null>(null)
  const [topicId, setTopicId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const topics = useTopics(subjectId)
  useEffect(() => { const t = setTimeout(() => { setQ(search.trim()); setPage(1) }, 300); return () => clearTimeout(t) }, [search])

  const params = new URLSearchParams({ page: String(page) })
  if (topicId) params.set('topicId', String(topicId)); else if (subjectId) params.set('subjectId', String(subjectId))
  if (q) params.set('search', q)
  const list = useFetch<{ questions: Row[]; total: number; page: number; pageSize: number }>(`/admin/questions?${params}`)

  const remove = async (r: Row) => {
    if (!confirm('Delete this question? Students’ answers to it are removed too.')) return
    try { await api(`/admin/questions/${r.id}`, { method: 'DELETE' }); if (editing === r.id) setEditing(null); list.reload() } catch (e) { alert((e as Error).message) }
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_480px]">
      <Card className="min-w-0 p-5">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Label text="Subject"><Select className="w-52" value={subjectId ?? ''} onChange={(e) => { setSubjectId(e.target.value ? Number(e.target.value) : null); setTopicId(null); setPage(1) }}>
            <option value="">All subjects</option>{subjects.data?.subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </Select></Label>
          <Label text="Topic"><Select className="w-52" disabled={!subjectId} value={topicId ?? ''} onChange={(e) => { setTopicId(e.target.value ? Number(e.target.value) : null); setPage(1) }}>
            <option value="">All topics</option>{topics.data?.topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </Select></Label>
          <label className="relative min-w-48 flex-1">
            <span className="sr-only">Search questions</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search question text" className={`${inputCls} h-10 pl-9`} />
          </label>
          <Button className="h-10" onClick={() => setEditing('new')}><Plus className="size-4" />New question</Button>
        </div>
        {list.loading && !list.data ? <Spinner /> : list.error || !list.data ? <ErrorState message={list.error ?? 'Could not load'} onRetry={list.reload} /> : list.data.questions.length ? (
          <>
            <ul className="divide-y divide-border">
              {list.data.questions.map((r) => (
                <li key={r.id} className={`flex items-start gap-3 py-3 ${editing === r.id ? 'bg-primary-soft/40' : ''}`}>
                  <button onClick={() => setEditing(r.id)} className="min-w-0 flex-1 text-left">
                    <div className="line-clamp-2 text-sm hover:text-primary">{r.statement}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                      <span>#{r.id}</span>·<span>{r.subjectTitle} / {r.topicTitle}</span>·<span>{TYPES.find((t) => t.v === r.type)?.label}</span>·<span className="capitalize">{r.difficulty}</span>
                      {r.attempts > 0 && <>·<span>{r.attempts} answer{r.attempts === 1 ? "" : "s"}, {r.accuracy}% correct</span></>}
                    </div>
                  </button>
                  <SourceBadge source={r.source} />
                  <button onClick={() => remove(r)} className="rounded p-1.5 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Delete question ${r.id}`}><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
            <Pager page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} />
          </>
        ) : <p className="text-sm text-muted">No questions match. Add one with “New question”.</p>}
      </Card>
      <Card className="h-fit p-5">
        {editing !== null && subjects.data ? (
          <QuestionForm key={String(editing)} id={editing} subjects={subjects.data.subjects} defaults={{ subjectId, topicId }}
            onSaved={list.reload} onClose={() => setEditing(null)} />
        ) : (
          <div className="space-y-2 text-sm text-muted">
            <p>Pick a question to edit it, or add a new one.</p>
            <p>All questions must be original practice questions. Do not paste official or previous-year exam questions.</p>
          </div>
        )}
      </Card>
    </div>
  )
}
