import { AlertTriangle, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ErrorState, Spinner } from '../../components/ui/States'
import { api, ApiError, type Issue } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { inputCls, Label, Notice, SourceBadge, TextArea } from './shared'

interface Section { key: string; name: string; part?: string; minutes: number; questions: number; subjects?: string[]; type?: 'coding' }
interface Template { title: string; durationMin: number; source?: string; disclaimer?: string; sections: Section[] }
interface Data { template: Template | null; source: 'seed' | 'admin' | null; subjects: { slug: string; title: string; questions: number }[] }
type Msg = { ok: boolean; text: string; issues?: Issue[] } | null

const blank: Template = { title: 'Full TCS NQT Practice Mock', durationMin: 0, sections: [] }

export default function AdminMockTemplate() {
  const { data, error, loading, reload } = useFetch<Data>('/admin/mock-template')
  const [t, setT] = useState<Template>(blank)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<Msg>(null)
  useEffect(() => { if (data) setT(data.template ?? blank) }, [data])

  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Could not load'} onRetry={reload} />

  const total = t.sections.reduce((a, s) => a + (Number(s.minutes) || 0), 0)
  const poolSize = (s: Section) => (s.subjects ?? []).reduce((a, slug) => a + (data.subjects.find((x) => x.slug === slug)?.questions ?? 0), 0)
  const setSection = (i: number, patch: Partial<Section>) => setT({ ...t, sections: t.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const toggleSubject = (i: number, slug: string) => {
    const cur = t.sections[i].subjects ?? []
    setSection(i, { subjects: cur.includes(slug) ? cur.filter((x) => x !== slug) : [...cur, slug] })
  }
  const addSection = () => setT({ ...t, sections: [...t.sections, { key: `section-${t.sections.length + 1}`, name: 'New section', part: 'Foundation', minutes: 20, questions: 10, subjects: [] }] })

  const save = async () => {
    setSaving(true); setMsg(null)
    const body: Template = {
      ...t, durationMin: total,
      sections: t.sections.map((s) => (s.type === 'coding' ? { key: s.key, name: s.name, part: s.part, minutes: s.minutes, questions: s.questions, type: 'coding' as const } : { ...s, type: undefined })),
    }
    try { await api('/admin/mock-template', { method: 'PUT', json: body }); setMsg({ ok: true, text: 'Mock template saved. New mock tests use it right away.' }); reload() }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError && e.issues.length ? 'Please fix these problems' : (e as Error).message, issues: e instanceof ApiError ? e.issues : [] }) }
    finally { setSaving(false) }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">Full mock test template {data.source && <SourceBadge source={data.source} />}</h2>
          <div className="text-sm text-muted">Total time: <span className="font-semibold text-text">{total} min</span> ({Math.floor(total / 60)}h {total % 60}m)</div>
        </div>
        <div className="flex gap-2 rounded-xl bg-warning-soft p-3 text-sm text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>Exam patterns change between hiring drives. Check the latest official TCS notification and update the sections and timing here. Keep the disclaimer: this is a practice mock, not an official test.</span>
        </div>
        <Label text="Title"><input className={`${inputCls} h-10`} value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} maxLength={150} /></Label>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Label text="Disclaimer shown to students"><TextArea rows={3} value={t.disclaimer ?? ''} onChange={(e) => setT({ ...t, disclaimer: e.target.value })} maxLength={500} /></Label>
          <Label text="Where this structure comes from"><TextArea rows={3} value={t.source ?? ''} onChange={(e) => setT({ ...t, source: e.target.value })} maxLength={1000} /></Label>
        </div>
      </Card>

      {t.sections.map((s, i) => {
        const pool = poolSize(s)
        return (
          <Card key={i} className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Section {i + 1}</h3>
              <button onClick={() => setT({ ...t, sections: t.sections.filter((_, j) => j !== i) })} className="rounded p-1.5 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Remove section ${i + 1}`}><X className="size-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Label text="Name"><input className={`${inputCls} h-10`} value={s.name} onChange={(e) => setSection(i, { name: e.target.value })} /></Label>
              <Label text="Key" hint="Lowercase, unique"><input className={`${inputCls} h-10 font-mono`} value={s.key} onChange={(e) => setSection(i, { key: e.target.value })} /></Label>
              <Label text="Part"><input className={`${inputCls} h-10`} value={s.part ?? ''} onChange={(e) => setSection(i, { part: e.target.value })} placeholder="Foundation / Advanced" /></Label>
              <Label text="Minutes"><input type="number" min={1} max={240} className={`${inputCls} h-10`} value={s.minutes} onChange={(e) => setSection(i, { minutes: Number(e.target.value) })} /></Label>
              <Label text={s.type === 'coding' ? 'Problems' : 'Questions'}><input type="number" min={1} max={100} className={`${inputCls} h-10`} value={s.questions} onChange={(e) => setSection(i, { questions: Number(e.target.value) })} /></Label>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.type === 'coding'} onChange={(e) => setSection(i, { type: e.target.checked ? 'coding' : undefined })} className="size-4 accent-[var(--primary)]" />Coding section (problems from the Coding Lab)</label>
            {s.type !== 'coding' && (
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Draw questions from</legend>
                <div className="flex flex-wrap gap-2">
                  {data.subjects.map((sub) => {
                    const on = (s.subjects ?? []).includes(sub.slug)
                    return (
                      <button key={sub.slug} type="button" onClick={() => toggleSubject(i, sub.slug)} aria-pressed={on}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${on ? 'border-primary bg-primary-soft text-primary' : 'border-border text-muted hover:border-primary'}`}>
                        {sub.title} <span className="opacity-70">({sub.questions})</span>
                      </button>
                    )
                  })}
                </div>
                {pool < s.questions && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-warning"><AlertTriangle className="size-3.5" />Only {pool} questions available in the chosen subjects; students will get fewer than {s.questions}.</p>
                )}
              </fieldset>
            )}
          </Card>
        )
      })}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={addSection}><Plus className="size-4" />Add section</Button>
        <Button loading={saving} onClick={save} disabled={!t.sections.length}>Save template</Button>
      </div>
      {msg && <Notice {...msg} />}
    </div>
  )
}
