import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, Eraser, Grid3x3, Lock, Send, Timer } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { isAnswered, QuestionView } from '../components/question/QuestionView'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { api } from '../lib/api'
import type { TestResult } from '../lib/types'
import { useTestRun } from '../store/testRun'

const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-card" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  )
}

export default function TestRunner() {
  const st = useTestRun()
  const nav = useNavigate()
  const [now, setNow] = useState(Date.now())
  const [confirm, setConfirm] = useState<'section' | 'final' | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const autoFired = useRef(false)
  const finishing = useRef(false) // set once submitted, so clearing the run doesn't bounce us back to /tests

  const { session } = st
  const sec = session?.sections[st.sectionIdx]
  const sectional = session?.timing === 'sectional'
  const items = sec ? [...sec.questions.map((q) => ({ kind: 'q' as const, q })), ...sec.coding.map((p) => ({ kind: 'c' as const, p }))] : []
  const item = items[st.questionIdx]
  const isLastSection = session ? st.sectionIdx === session.sections.length - 1 : true
  const deadline = !session ? 0 : sectional ? st.sectionStartedAt + (sec?.minutes ?? 0) * 60_000 : st.startedAt + session.totalSec * 1000
  const remaining = Math.max(0, deadline - now)

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  useEffect(() => {
    if (item?.kind === 'q' && !st.visited[item.q.id]) st.set({ visited: { ...st.visited, [item.q.id]: true } })
  }, [item, st])
  useEffect(() => {
    if (!session) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [session])

  const submit = useCallback(async () => {
    const s = useTestRun.getState()
    if (!s.session) return
    setSubmitting(true); setSubmitError(null)
    try {
      const result = await api<TestResult>('/tests/submit', {
        json: { token: s.session.token, answers: s.answers, coding: s.coding, secondsTaken: Math.round((Date.now() - s.startedAt) / 1000) },
      })
      finishing.current = true
      s.set({ lastResult: result })
      nav(result.attemptId ? `/tests/result/${result.attemptId}` : '/tests/result', { replace: true })
      s.clear()
    } catch (e) {
      setSubmitError((e as Error).message)
    } finally { setSubmitting(false) }
  }, [nav])

  const nextSection = useCallback(() => {
    const s = useTestRun.getState()
    s.set({ sectionIdx: s.sectionIdx + 1, questionIdx: 0, sectionStartedAt: Date.now() })
    setConfirm(null)
    autoFired.current = false
  }, [])

  // Time's up: move to the next section, or submit the whole test.
  useEffect(() => {
    if (!session || remaining > 0 || autoFired.current || submitting) return
    autoFired.current = true
    if (sectional && !isLastSection) nextSection()
    else submit()
  }, [remaining, session, sectional, isLastSection, nextSection, submit, submitting])

  if (!session || !sec) return finishing.current ? null : <Navigate to="/tests" replace />
  const allowedMs = (sectional ? sec.minutes ?? 0 : session.totalSec / 60) * 60_000
  const lowTime = remaining < Math.min(5 * 60_000, allowedMs * 0.2)

  const go = (i: number) => { st.set({ questionIdx: Math.max(0, Math.min(items.length - 1, i)) }); setPaletteOpen(false) }
  const allQs = (sectional ? [sec] : session.sections).flatMap((s) => s.questions)
  const answeredCount = allQs.filter((q) => isAnswered(q, st.answers[q.id])).length
  const markedCount = allQs.filter((q) => st.marked[q.id]).length

  const status = (id: number, q: (typeof allQs)[number]) => {
    const a = isAnswered(q, st.answers[id]), m = st.marked[id]
    if (a && m) return 'bg-primary text-on-primary ring-2 ring-success'
    if (m) return 'bg-primary text-on-primary'
    if (a) return 'bg-success text-white'
    if (st.visited[id]) return 'bg-danger text-white'
    return 'bg-surface-2 text-muted'
  }

  const palette = (
    <div className="space-y-3">
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
        {items.map((it, i) => (
          <button key={i} onClick={() => go(i)} aria-label={`Question ${i + 1}`} aria-current={i === st.questionIdx}
            className={`aspect-square rounded-lg text-sm font-semibold ${it.kind === 'q' ? status(it.q.id, it.q) : st.coding[it.p.id]?.code ? 'bg-success text-white' : 'bg-surface-2 text-muted'} ${i === st.questionIdx ? 'outline-2 outline-offset-2 outline-text' : ''}`}>
            {i + 1}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-success" />Answered</span>
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-danger" />Not answered</span>
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-surface-2 ring-1 ring-border" />Not visited</span>
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-primary" />Marked for review</span>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card className="sticky top-14 z-20 flex flex-wrap items-center gap-3 p-3 lg:top-2">
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{session.label}</div>
          <div className="text-xs text-muted">{sectional ? `Section ${st.sectionIdx + 1} of ${session.sections.length}: ${sec.name}` : `${allQs.length} questions`}</div>
        </div>
        <div className={`flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-lg font-bold tabular-nums ${lowTime ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'}`} role="timer" aria-label="Time remaining">
          <Timer className="size-5" />{fmt(remaining)}
        </div>
        <Button variant="secondary" className="lg:hidden" onClick={() => setPaletteOpen((v) => !v)}><Grid3x3 className="size-4" />Questions</Button>
        <Button onClick={() => setConfirm(sectional && !isLastSection ? 'section' : 'final')}><Send className="size-4" />{sectional && !isLastSection ? 'Submit section' : 'Submit test'}</Button>
      </Card>

      {session.notes.length > 0 && st.sectionIdx === 0 && st.questionIdx === 0 && (
        <div className="flex gap-2 rounded-xl bg-warning-soft p-3 text-sm text-warning"><AlertTriangle className="mt-0.5 size-4 shrink-0" /><div>{session.notes.map((n) => <div key={n}>{n}</div>)}</div></div>
      )}

      {/* Section tabs */}
      {session.sections.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {session.sections.map((s, i) => {
            const locked = sectional && i !== st.sectionIdx
            return (
              <button key={s.key} disabled={locked} onClick={() => st.set({ sectionIdx: i, questionIdx: 0 })}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium ${i === st.sectionIdx ? 'bg-primary text-on-primary' : 'border border-border bg-surface text-muted'} disabled:opacity-60`}>
                {locked && <Lock className="size-3.5" />}{s.name}{sectional && i < st.sectionIdx && ' ✓'}
              </button>
            )
          })}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <Card className="p-5 sm:p-6">
          {item?.kind === 'q' && (
            <QuestionView key={item.q.id} q={item.q} index={st.questionIdx} answer={st.answers[item.q.id]}
              onAnswer={(a) => st.set({ answers: { ...st.answers, [item.q.id]: a } })} />
          )}
          {item?.kind === 'c' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-muted">Question {st.questionIdx + 1}</span><Badge tone="warning">coding</Badge><Badge>{item.p.difficulty}</Badge></div>
              <h2 className="text-lg font-semibold">{item.p.title}</h2>
              <p className="whitespace-pre-line leading-relaxed">{item.p.description}</p>
              {item.p.samples.map((s, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-2">
                  <pre className="rounded-xl bg-surface-2 p-3 font-mono text-sm"><b className="text-xs text-muted">Input</b>{'\n'}{s.input}</pre>
                  <pre className="rounded-xl bg-surface-2 p-3 font-mono text-sm"><b className="text-xs text-muted">Output</b>{'\n'}{s.output}</pre>
                </div>
              ))}
              <select value={st.coding[item.p.id]?.language ?? 'python'} aria-label="Language"
                onChange={(e) => st.set({ coding: { ...st.coding, [item.p.id]: { language: e.target.value, code: st.coding[item.p.id]?.code ?? item.p.starter?.[e.target.value] ?? '' } } })}
                className="h-10 rounded-xl border border-border bg-surface px-3 text-sm">
                {['python', 'java', 'c', 'cpp'].map((l) => <option key={l} value={l}>{l === 'cpp' ? 'C++' : l[0].toUpperCase() + l.slice(1)}</option>)}
              </select>
              <textarea spellCheck={false} aria-label="Your solution" rows={14}
                value={st.coding[item.p.id]?.code ?? item.p.starter?.[st.coding[item.p.id]?.language ?? 'python'] ?? ''}
                onChange={(e) => st.set({ coding: { ...st.coding, [item.p.id]: { language: st.coding[item.p.id]?.language ?? 'python', code: e.target.value } } })}
                className="w-full rounded-xl border border-border bg-[#1b1736] p-3 font-mono text-sm text-[#e6e1ff] outline-none focus:border-primary" />
              <p className="text-xs text-muted">Coding answers are not auto-graded in this mock. After submitting, compare your code with the reference approach in the results.</p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button variant="ghost" disabled={st.questionIdx === 0} onClick={() => go(st.questionIdx - 1)}><ArrowLeft className="size-4" />Previous</Button>
            {item?.kind === 'q' && (
              <>
                <Button variant="ghost" onClick={() => { const a = { ...st.answers }; delete a[item.q.id]; st.set({ answers: a }) }}><Eraser className="size-4" />Clear</Button>
                <Button variant="secondary" onClick={() => { st.set({ marked: { ...st.marked, [item.q.id]: !st.marked[item.q.id] } }); if (!st.marked[item.q.id]) go(st.questionIdx + 1) }}>
                  <Bookmark className="size-4" />{st.marked[item.q.id] ? 'Unmark' : 'Mark for review & next'}
                </Button>
              </>
            )}
            <Button className="ml-auto" disabled={st.questionIdx === items.length - 1} onClick={() => go(st.questionIdx + 1)}>Save & next<ArrowRight className="size-4" /></Button>
          </div>
        </Card>

        <Card className={`h-fit p-4 lg:sticky lg:top-28 ${paletteOpen ? 'block' : 'hidden lg:block'}`}>
          <div className="mb-3 text-sm font-semibold">{sec.name}</div>
          {palette}
          <div className="mt-3 border-t border-border pt-3 text-xs text-muted">{answeredCount} answered · {markedCount} marked · {allQs.length - answeredCount} left</div>
        </Card>
      </div>

      {confirm && (
        <Modal onClose={() => !submitting && setConfirm(null)}>
          <h2 className="text-lg font-bold">{confirm === 'section' ? `Submit ${sec.name}?` : 'Submit your test?'}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-success-soft p-2"><div className="text-xl font-bold text-success">{answeredCount}</div>answered</div>
            <div className="rounded-xl bg-primary-soft p-2"><div className="text-xl font-bold text-primary">{markedCount}</div>marked</div>
            <div className="rounded-xl bg-danger-soft p-2"><div className="text-xl font-bold text-danger">{allQs.length - answeredCount}</div>unanswered</div>
          </div>
          <p className="mt-3 text-sm text-muted">{confirm === 'section' ? "You can't return to this section after submitting it." : 'Your answers will be graded and explanations shown.'}</p>
          {submitError && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{submitError}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" disabled={submitting} onClick={() => setConfirm(null)}>Keep working</Button>
            <Button loading={submitting} onClick={confirm === 'section' ? nextSection : submit}>{confirm === 'section' ? 'Submit section' : 'Submit test'}</Button>
          </div>
        </Modal>
      )}
      {!confirm && submitError && (
        <Modal onClose={() => setSubmitError(null)}>
          <h2 className="text-lg font-bold">Couldn't submit</h2>
          <p className="mt-2 text-sm text-danger">{submitError}</p>
          <div className="mt-4 flex justify-end"><Button loading={submitting} onClick={submit}>Try again</Button></div>
        </Modal>
      )}
    </div>
  )
}
