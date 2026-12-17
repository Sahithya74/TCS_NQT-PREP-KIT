import { AnimatePresence, motion } from 'framer-motion'
import { shown, toneVar, type Visual } from './types'

const pop = { initial: { opacity: 0, scale: 0.85 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0 }, transition: { type: 'spring' as const, stiffness: 260, damping: 22 } }

function PercentGrid({ v, step }: { v: Extract<Visual, { kind: 'percentGrid' }>; step: number }) {
  const value = v.values[Math.min(step, v.values.length - 1)]
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid grid-cols-10 gap-[3px] rounded-xl bg-surface p-2 shadow-card" role="img" aria-label={`${value} out of 100 squares filled`}>
        {Array.from({ length: 100 }, (_, i) => (
          <motion.span key={i} className="size-3.5 rounded-[3px] sm:size-4"
            animate={{ backgroundColor: i < value ? 'var(--primary)' : 'var(--surface-2)' }}
            transition={{ delay: (i % 100) * 0.006, duration: 0.2 }} />
        ))}
      </div>
      <motion.div key={value} {...pop} className="text-lg font-bold">{v.label ? v.label.replaceAll('{v}', String(value)) : `${value} out of 100 = ${value}%`}</motion.div>
    </div>
  )
}

function Bars({ v, step }: { v: Extract<Visual, { kind: 'bars' }>; step: number }) {
  const max = Math.max(...v.items.map((i) => i.value))
  return (
    <div className="w-full space-y-3">
      {v.items.map((it, i) => (
        <div key={i} className={`transition-opacity duration-300 ${shown(it.at, step) ? 'opacity-100' : 'opacity-0'}`}>
          <div className="mb-1 flex justify-between text-sm font-medium"><span>{it.label}</span><span>{v.unit === '₹' ? `₹${it.value}` : `${it.value}${v.unit ?? ''}`}</span></div>
          <div className="h-7 overflow-hidden rounded-lg bg-surface-2">
            <motion.div className="h-full rounded-lg" style={{ background: toneVar(it.tone) }}
              initial={{ width: 0 }} animate={{ width: shown(it.at, step) ? `${(100 * it.value) / max}%` : 0 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Ratio({ v, step }: { v: Extract<Visual, { kind: 'ratio' }>; step: number }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-4">
        {v.parts.map((p, i) => (
          <div key={i} className={`flex flex-col items-center gap-2 transition-opacity duration-300 ${shown(p.at, step) ? 'opacity-100' : 'opacity-0'}`}>
            <div className="flex max-w-[180px] flex-wrap justify-center gap-1">
              {Array.from({ length: p.value }, (_, j) => (
                <motion.span key={j} className="size-6 rounded-md" style={{ background: toneVar(p.tone ?? (['primary', 'accent', 'success', 'warning'] as const)[i % 4]) }}
                  initial={{ scale: 0 }} animate={{ scale: shown(p.at, step) ? 1 : 0 }} transition={{ delay: j * 0.05 }} />
              ))}
            </div>
            <span className="text-sm font-semibold">{p.label}: {p.value}</span>
          </div>
        ))}
      </div>
      {v.caption && <div className="rounded-full bg-surface px-3 py-1 text-sm font-semibold shadow-card">{v.caption}</div>}
    </div>
  )
}

function Sequence({ v, step }: { v: Extract<Visual, { kind: 'sequence' }>; step: number }) {
  const last = v.items.length - 1
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {v.items.map((it, i) => {
          const hidden = i === last && v.revealLastAt !== undefined && step < v.revealLastAt
          return (
            <motion.div key={i} {...pop} transition={{ ...pop.transition, delay: i * 0.08 }}
              className={`grid h-12 min-w-12 place-items-center rounded-xl px-2 text-lg font-bold shadow-card ${hidden ? 'bg-warning-soft text-warning' : i === last && v.revealLastAt !== undefined ? 'bg-success-soft text-success' : 'bg-surface'}`}>
              {hidden ? '?' : it}
            </motion.div>
          )
        })}
      </div>
      {v.diffs && (
        <div className="flex flex-wrap items-center justify-center gap-2 pl-7">
          {v.diffs.map((d, i) => (
            <span key={i} className={`min-w-12 text-center text-sm font-semibold text-primary transition-opacity duration-300 ${shown(d.at, step) ? 'opacity-100' : 'opacity-0'}`}>{d.text}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function Tree({ v, step }: { v: Extract<Visual, { kind: 'tree' }>; step: number }) {
  const pos = new Map(v.nodes.map((n) => [n.id, n]))
  const color = (g?: string) => (g === 'm' ? 'var(--accent)' : g === 'f' ? 'var(--danger)' : 'var(--muted)')
  return (
    <svg viewBox="0 0 400 240" className="w-full max-w-md" role="img" aria-label="Family tree diagram">
      {v.edges.map((e, i) => {
        const a = pos.get(e.from), b = pos.get(e.to)
        if (!a || !b || !shown(e.at, step)) return null
        if (e.type === 'child') {
          const midY = (a.y + b.y) / 2
          return <motion.path key={i} d={`M${a.x} ${a.y + 18} V${midY} H${b.x} V${b.y - 18}`} fill="none" stroke="var(--muted)" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
        }
        return (
          <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <line x1={a.x + 18} y1={a.y - (e.type === 'marriage' ? 3 : 0)} x2={b.x - 18} y2={b.y - (e.type === 'marriage' ? 3 : 0)} stroke="var(--muted)" strokeWidth="2" strokeDasharray={e.type === 'sibling' ? '5 4' : undefined} />
            {e.type === 'marriage' && <line x1={a.x + 18} y1={a.y + 3} x2={b.x - 18} y2={b.y + 3} stroke="var(--muted)" strokeWidth="2" />}
          </motion.g>
        )
      })}
      <AnimatePresence>
        {v.nodes.filter((n) => shown(n.at, step)).map((n) => {
          const hl = n.highlight !== undefined && step >= n.highlight
          return (
            <motion.g key={n.id} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: `${n.x}px ${n.y}px` }}>
              {hl && <motion.circle cx={n.x} cy={n.y} r="25" fill="none" stroke="var(--warning)" strokeWidth="3" animate={{ r: [24, 27, 24] }} transition={{ duration: 1.4, repeat: Infinity }} />}
              {n.gender === 'm'
                ? <rect x={n.x - 18} y={n.y - 18} width="36" height="36" rx="8" fill="var(--surface)" stroke={color(n.gender)} strokeWidth="2.5" />
                : <circle cx={n.x} cy={n.y} r="18" fill="var(--surface)" stroke={color(n.gender)} strokeWidth="2.5" />}
              <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">{n.label.slice(0, 2)}</text>
              {n.label.length > 2 && <text x={n.x} y={n.y + 34} textAnchor="middle" fontSize="11" fill="var(--muted)" stroke="var(--surface)" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{n.label}</text>}
            </motion.g>
          )
        })}
      </AnimatePresence>
    </svg>
  )
}

function Circles({ v, step }: { v: Extract<Visual, { kind: 'circles' }>; step: number }) {
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <svg viewBox="0 0 400 240" className="w-full max-w-md" role="img" aria-label="Set diagram">
        <AnimatePresence>
          {v.circles.filter((c) => shown(c.at, step)).map((c) => (
            <motion.g key={c.label} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: `${c.cx}px ${c.cy}px` }}>
              <circle cx={c.cx} cy={c.cy} r={c.r} fill={toneVar(c.tone)} fillOpacity="0.16" stroke={toneVar(c.tone)} strokeWidth="2.5" />
              <text x={c.cx} y={c.cy - c.r + 22} textAnchor="middle" fontSize="14" fontWeight="700" fill={toneVar(c.tone)}>{c.label}</text>
            </motion.g>
          ))}
        </AnimatePresence>
      </svg>
      {v.note && <p className="text-center text-sm text-muted">{v.note}</p>}
    </div>
  )
}

const FN: Record<string, { label: string; f: (n: number) => number; tone: string }> = {
  '1': { label: 'O(1)', f: () => 1, tone: 'var(--success)' },
  logn: { label: 'O(log n)', f: (n) => Math.log2(n), tone: 'var(--accent)' },
  n: { label: 'O(n)', f: (n) => n, tone: 'var(--primary)' },
  nlogn: { label: 'O(n log n)', f: (n) => n * Math.log2(n), tone: 'var(--warning)' },
  n2: { label: 'O(n²)', f: (n) => n * n, tone: 'var(--danger)' },
}

function Growth({ v, step }: { v: Extract<Visual, { kind: 'growth' }>; step: number }) {
  const W = 360, H = 210, N = 16, maxY = 64
  const pts = (fn: (n: number) => number) =>
    Array.from({ length: N }, (_, i) => {
      const n = i + 1
      return `${20 + (i / (N - 1)) * (W - 40)},${H - 20 - (Math.min(fn(n), maxY) / maxY) * (H - 40)}`
    }).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" role="img" aria-label="Growth of running time as input grows">
      <line x1="20" y1={H - 20} x2={W - 10} y2={H - 20} stroke="var(--border)" strokeWidth="2" />
      <line x1="20" y1="10" x2="20" y2={H - 20} stroke="var(--border)" strokeWidth="2" />
      <text x={W - 12} y={H - 6} textAnchor="end" fontSize="11" fill="var(--muted)">input size n →</text>
      <text x="26" y="16" fontSize="11" fill="var(--muted)">steps ↑</text>
      {v.curves.filter((c) => shown(c.at, step)).map((c) => {
        const d = FN[c.fn]
        const last = pts(d.f).split(' ').at(-1)!.split(',').map(Number)
        return (
          <g key={c.fn}>
            <motion.polyline points={pts(d.f)} fill="none" stroke={d.tone} strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
            <text x={Math.min(last[0], W - 60)} y={Math.max(last[1] - 6, 24)} fontSize="12" fontWeight="700" fill={d.tone}>{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

function Timeline({ v, step }: { v: Extract<Visual, { kind: 'timeline' }>; step: number }) {
  return (
    <div className="relative w-full max-w-lg px-4 py-14">
      <div className="h-1 rounded-full bg-border" />
      <div className="mt-2 flex justify-between text-xs font-semibold uppercase tracking-wide text-muted"><span>Past</span><span>Now</span><span>Future</span></div>
      {v.marks.filter((m) => shown(m.at, step)).map((m) => (
        <motion.div key={m.label} {...pop} className="absolute top-3 -translate-x-1/2 text-center" style={{ left: `calc(1rem + ${m.pos} * (100% - 2rem))` }}>
          <div className="whitespace-nowrap rounded-lg px-2 py-1 text-sm font-bold text-white" style={{ background: toneVar(m.tone) }}>{m.label}</div>
          <div className="mx-auto mt-1 size-3 rounded-full" style={{ background: toneVar(m.tone) }} />
          {m.sub && <div className="mt-6 whitespace-nowrap text-xs text-muted">{m.sub}</div>}
        </motion.div>
      ))}
    </div>
  )
}

export function VisualView({ v, step }: { v: Visual; step: number }) {
  switch (v.kind) {
    case 'percentGrid': return <PercentGrid v={v} step={step} />
    case 'bars': return <Bars v={v} step={step} />
    case 'ratio': return <Ratio v={v} step={step} />
    case 'sequence': return <Sequence v={v} step={step} />
    case 'tree': return <Tree v={v} step={step} />
    case 'circles': return <Circles v={v} step={step} />
    case 'growth': return <Growth v={v} step={step} />
    case 'timeline': return <Timeline v={v} step={step} />
  }
}
