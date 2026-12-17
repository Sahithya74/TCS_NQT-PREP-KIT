import { CheckCircle2, XCircle } from 'lucide-react'
import type { Answer, CheckResult, Question } from '../../lib/types'
import { Badge, levelTone } from '../ui/Badge'

const inputCls = 'h-12 w-full max-w-sm rounded-xl border-2 border-border bg-surface px-4 text-lg outline-none focus:border-primary disabled:opacity-80'

/** True when the learner has given a complete answer that can be submitted. */
export function isAnswered(q: Question, a: Answer | undefined) {
  if (a === undefined || a === '') return false
  if (q.type === 'match') return Array.isArray(a) && a.length === q.left!.length && a.every(Boolean)
  return true
}

/**
 * Renders a question and its answer input. `result` (from the server, after
 * submission) turns on correct/incorrect styling. `review` mode shows a
 * pending answer without feedback (used in timed tests).
 */
export function QuestionView({ q, answer, onAnswer, result, disabled, index, skipped }: {
  q: Question; answer?: Answer; onAnswer: (a: Answer) => void; result?: CheckResult | null; disabled?: boolean; index?: number; skipped?: boolean
}) {
  const locked = disabled || !!result
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {index !== undefined && <span className="font-semibold text-muted">Question {index + 1}</span>}
        <Badge tone={levelTone[q.difficulty]}>{q.difficulty}</Badge>
        <span className="text-muted">{q.topic}</span>
      </div>
      <p className="whitespace-pre-line text-lg font-medium leading-relaxed">{q.statement}</p>
      {q.code && <pre className="overflow-x-auto rounded-xl bg-[#1b1736] p-4 font-mono text-sm leading-6 text-[#e6e1ff]">{q.code}</pre>}

      {(q.type === 'mcq' || q.type === 'logic') && q.options && (
        <div className="grid gap-2" role="radiogroup">
          {q.options.map((o, i) => {
            const selected = answer === i
            let cls = selected ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-primary/60'
            if (result) cls = i === result.correctValue ? 'border-success bg-success-soft' : selected ? 'border-danger bg-danger-soft' : 'border-border bg-surface opacity-60'
            return (
              <button key={i} role="radio" aria-checked={selected} disabled={locked} onClick={() => onAnswer(i)}
                className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left font-medium transition disabled:cursor-default ${cls}`}>
                <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${selected ? 'bg-primary text-on-primary' : 'bg-surface-2'}`}>{String.fromCharCode(65 + i)}</span>
                <span className="flex-1">{o}</span>
                {result && i === result.correctValue && <CheckCircle2 className="size-5 text-success" />}
                {result && selected && i !== result.correctValue && <XCircle className="size-5 text-danger" />}
              </button>
            )
          })}
        </div>
      )}

      {(q.type === 'numeric' || q.type === 'fill' || q.type === 'output') && (
        <input className={inputCls} disabled={locked} value={answer === undefined ? '' : String(answer)}
          inputMode={q.type === 'numeric' ? 'decimal' : 'text'} placeholder={q.type === 'numeric' ? 'Enter a number' : q.type === 'output' ? 'Type the exact output' : 'Type your answer'}
          aria-label="Your answer" onChange={(e) => onAnswer(e.target.value)} />
      )}

      {q.type === 'match' && q.left && q.right && (
        <div className="grid gap-2">
          {q.left.map((l, i) => {
            const cur = Array.isArray(answer) ? answer[i] ?? '' : ''
            return (
              <div key={l} className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-border bg-surface px-4 py-2.5">
                <span className="min-w-20 font-semibold">{l}</span>
                <span className="text-muted">→</span>
                <select disabled={locked} value={cur} aria-label={`Match for ${l}`}
                  onChange={(e) => {
                    const next = Array.isArray(answer) ? [...answer] : Array(q.left!.length).fill('')
                    next[i] = e.target.value
                    onAnswer(next)
                  }}
                  className="h-10 min-w-40 flex-1 rounded-lg border border-border bg-surface px-2">
                  <option value="">Choose…</option>
                  {q.right!.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            )
          })}
        </div>
      )}

      {result && (
        <div className={`rounded-2xl p-4 ${result.correct ? 'bg-success-soft' : skipped ? 'bg-surface-2' : 'bg-danger-soft'}`} role="status">
          <div className={`flex items-center gap-2 font-bold ${result.correct ? 'text-success' : skipped ? 'text-muted' : 'text-danger'}`}>
            {result.correct ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
            {result.correct ? 'Correct!' : skipped ? 'Not answered' : 'Not quite'}
          </div>
          {!result.correct && <p className="mt-1 text-sm"><span className="font-semibold">Correct answer:</span> {result.correctAnswer}</p>}
          <p className="mt-2 text-sm leading-relaxed"><span className="font-semibold">How to solve it: </span>{result.explanation}</p>
        </div>
      )}
    </div>
  )
}
