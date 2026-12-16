import { motion } from 'framer-motion'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../ui/Button'
import { shown, type Frame, type Scene } from './types'
import { VisualView } from './visuals'

const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } }

function Reveal({ at, step, children, className = '' }: { at?: number; step: number; children: ReactNode; className?: string }) {
  if (!shown(at, step)) return null
  return <motion.div {...fade} className={className}>{children}</motion.div>
}

const Heading = ({ children }: { children: ReactNode }) => <h2 className="text-xl font-bold leading-snug sm:text-2xl">{children}</h2>

/** Two-column on wide screens when a visual exists; stacked on phones. */
function Split({ left, right }: { left: ReactNode; right?: ReactNode }) {
  if (!right) return <div className="mx-auto w-full max-w-2xl space-y-4">{left}</div>
  return (
    <div className="grid w-full items-center gap-6 md:grid-cols-2">
      <div className="space-y-4">{left}</div>
      <div className="flex justify-center">{right}</div>
    </div>
  )
}

type S<T extends Scene['type']> = Extract<Scene, { type: T }>

function Explain({ s, step }: { s: S<'explain'>; step: number }) {
  return (
    <Split
      left={<>
        <Heading>{s.heading}</Heading>
        {s.big && <motion.div {...fade} className="inline-block rounded-2xl bg-primary-soft px-5 py-3 text-2xl font-extrabold text-primary sm:text-3xl">{s.big}</motion.div>}
        {s.points && (
          <ul className="space-y-2">
            {s.points.map((p, i) => (
              <Reveal key={i} at={p.at} step={step}>
                <li className="flex gap-3 rounded-xl bg-surface px-4 py-3 shadow-card"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />{p.text}</li>
              </Reveal>
            ))}
          </ul>
        )}
      </>}
      right={s.visual && <VisualView v={s.visual} step={step} />}
    />
  )
}

function Formula({ s, step }: { s: S<'formula'>; step: number }) {
  return (
    <Split
      left={<>
        <Heading>{s.heading}</Heading>
        <div className="space-y-2">
          {s.lines.map((l, i) => (
            <Reveal key={i} at={l.at} step={step}>
              <div className={`rounded-xl px-4 py-3 font-mono text-[15px] sm:text-base ${l.emphasis ? 'border-2 border-primary bg-primary-soft font-bold text-primary' : 'bg-surface shadow-card'}`}>{l.text}</div>
            </Reveal>
          ))}
        </div>
        {s.note && <p className="text-sm text-muted">{s.note}</p>}
      </>}
      right={s.visual && <VisualView v={s.visual} step={step} />}
    />
  )
}

function Example({ s, step }: { s: S<'example'>; step: number }) {
  return (
    <Split
      left={<>
        <Heading>{s.heading}</Heading>
        <div className="rounded-xl border-l-4 border-accent bg-accent-soft px-4 py-3 font-medium">{s.problem}</div>
        <ol className="space-y-2">
          {s.steps.map((st, i) => (
            <Reveal key={i} at={st.at} step={step}>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-on-primary">{i + 1}</span><span className="font-mono text-[15px]">{st.text}</span></li>
            </Reveal>
          ))}
        </ol>
        <Reveal at={s.answer.at} step={step}>
          <div className="inline-flex items-center gap-2 rounded-xl bg-success-soft px-4 py-2 font-bold text-success"><CheckCircle2 className="size-5" />{s.answer.text}</div>
        </Reveal>
      </>}
      right={s.visual && <VisualView v={s.visual} step={step} />}
    />
  )
}

function CodeTrace({ s, step }: { s: S<'code'>; step: number }) {
  const f: Frame = s.frames[Math.min(step, s.frames.length - 1)]
  const prev: Frame | undefined = step > 0 ? s.frames[Math.min(step - 1, s.frames.length - 1)] : undefined
  return (
    <div className="w-full space-y-3">
      <Heading>{s.heading}</Heading>
      <div className="grid gap-4 md:grid-cols-[1.15fr_1fr]">
        <pre className="overflow-x-auto rounded-xl bg-[#1b1736] p-3 text-[13px] leading-6 text-[#e6e1ff] sm:text-sm" aria-label={`${s.language} code`}>
          {s.code.map((line, i) => (
            <div key={i} className={`flex rounded px-1 transition-colors ${f.line === i + 1 ? 'bg-[#7048e8]/45' : ''}`}>
              <span className="w-7 shrink-0 select-none text-right text-[#8b84b8]">{i + 1}</span>
              <span className="whitespace-pre pl-3">{line || ' '}</span>
            </div>
          ))}
        </pre>
        <div className="space-y-3">
          {f.vars && (
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Variables</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(f.vars).map(([k, val]) => {
                  const changed = prev?.vars?.[k] !== val
                  return (
                    <motion.div key={k + String(val)} initial={changed ? { scale: 1.15, backgroundColor: 'var(--warning-soft)' } : false} animate={{ scale: 1, backgroundColor: 'var(--surface)' }} transition={{ duration: 0.6 }}
                      className="min-w-16 rounded-xl border border-border px-3 py-1.5 text-center shadow-card">
                      <div className="font-mono text-xs text-muted">{k}</div>
                      <div className="font-mono text-lg font-bold">{String(val)}</div>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )}
          {f.array && (
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{f.array.name}</div>
              <div className="flex flex-wrap gap-1">
                {f.array.values.map((val, i) => {
                  const active = f.array!.active?.includes(i), done = f.array!.done?.includes(i)
                  return (
                    <div key={i} className="text-center">
                      <motion.div layout className={`grid size-10 place-items-center rounded-lg border-2 font-mono font-bold ${active ? 'border-primary bg-primary-soft text-primary' : done ? 'border-success bg-success-soft text-success' : 'border-border bg-surface'}`}>{val}</motion.div>
                      <div className="text-[10px] text-muted">{i}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {f.stack && (
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{f.stack.label}</div>
              <div className={`flex gap-1 ${f.stack.mode === 'queue' ? 'flex-row items-center' : 'w-28 flex-col-reverse'}`}>
                {f.stack.items.length === 0 && <div className="rounded-lg border-2 border-dashed border-border px-3 py-2 text-xs text-muted">empty</div>}
                {f.stack.items.map((it, i) => (
                  <motion.div key={it + i} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                    className={`rounded-lg border-2 px-3 py-1.5 text-center font-mono text-sm font-bold ${i === f.stack!.items.length - 1 ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface'}`}>{it}</motion.div>
                ))}
              </div>
              <div className="mt-1 text-[11px] text-muted">{f.stack.mode === 'queue' ? 'front ← … ← rear' : 'top is highlighted'}</div>
            </div>
          )}
          {f.output && (
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Output</div>
              <div className="min-h-10 rounded-xl bg-[#1b1736] px-3 py-2 font-mono text-sm text-[#9cf3c0]">{f.output.join('\n') || ' '}</div>
            </div>
          )}
          {f.note && <motion.p key={f.note} {...fade} className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">{f.note}</motion.p>}
        </div>
      </div>
    </div>
  )
}

function VisualScene({ s, step }: { s: S<'visual'>; step: number }) {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <Heading>{s.heading}</Heading>
      <VisualView v={s.visual} step={step} />
      {s.points && (
        <div className="flex flex-wrap justify-center gap-2">
          {s.points.map((p, i) => <Reveal key={i} at={p.at} step={step}><span className="inline-block rounded-full bg-surface px-3 py-1.5 text-sm font-medium shadow-card">{p.text}</span></Reveal>)}
        </div>
      )}
    </div>
  )
}

export function Checkpoint({ s, onDone }: { s: S<'checkpoint'>; onDone: () => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const correct = picked === s.answer
  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-primary">Quick check</div>
      <Heading>{s.question}</Heading>
      <div className="grid gap-2">
        {s.options.map((o, i) => {
          const state = picked === null ? '' : i === s.answer ? 'border-success bg-success-soft' : i === picked ? 'border-danger bg-danger-soft' : 'opacity-60'
          return (
            <button key={i} disabled={picked !== null} onClick={() => setPicked(i)}
              className={`flex items-center gap-3 rounded-xl border-2 border-border bg-surface px-4 py-3 text-left font-medium transition hover:border-primary disabled:cursor-default ${state}`}>
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-sm font-bold">{String.fromCharCode(65 + i)}</span>{o}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <motion.div {...fade} className={`rounded-xl p-4 ${correct ? 'bg-success-soft' : 'bg-danger-soft'}`}>
          <div className={`flex items-center gap-2 font-bold ${correct ? 'text-success' : 'text-danger'}`}>
            {correct ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}{correct ? 'Correct!' : 'Not quite.'}
          </div>
          <p className="mt-1 text-sm">{s.explanation}</p>
          <div className="mt-3 flex gap-2">
            {!correct && <Button variant="secondary" onClick={() => setPicked(null)}>Try again</Button>}
            <Button onClick={onDone}>Continue</Button>
          </div>
        </motion.div>
      )}
    </div>
  )
}

export function SceneView({ scene, step, onCheckpointDone }: { scene: Scene; step: number; onCheckpointDone: () => void }) {
  switch (scene.type) {
    case 'explain': return <Explain s={scene} step={step} />
    case 'formula': return <Formula s={scene} step={step} />
    case 'example': return <Example s={scene} step={step} />
    case 'code': return <CodeTrace s={scene} step={step} />
    case 'visual': return <VisualScene s={scene} step={step} />
    case 'checkpoint': return <Checkpoint s={scene} onDone={onCheckpointDone} />
  }
}

export const sceneTitle = (s: Scene) => (s.type === 'checkpoint' ? 'Quick check' : s.heading)
