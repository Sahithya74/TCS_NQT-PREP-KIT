import { motion } from 'framer-motion'
import { Check, ChevronLeft, ChevronRight, RotateCcw, Shuffle, Target, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'

interface FlashCard { id: number; category: string; front: string; back: string; status: 'new' | 'known' | 'revise' }
interface Resp { cards: FlashCard[]; categories: { name: string; count: number }[]; reviewedToday: number }

const DAILY_TARGET = 20

function shuffled<T>(a: T[]) {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}

export default function Flashcards() {
  const [params, setParams] = useSearchParams()
  const user = useAuth((s) => s.user)
  const category = params.get('category') ?? ''
  const mode = params.get('mode') === 'revise' ? 'revise' : 'all'
  const { data, error, loading, reload } = useFetch<Resp>(`/flashcards?${new URLSearchParams({ ...(category && { category }), mode })}`)

  const [order, setOrder] = useState<number[]>([])
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [marks, setMarks] = useState<Record<number, 'known' | 'revise'>>({})
  const [reviewedNow, setReviewedNow] = useState(0)

  useEffect(() => { if (data) { setOrder(data.cards.map((c) => c.id)); setIdx(0); setFlipped(false); setMarks({}); setReviewedNow(0) } }, [data])
  const byId = useMemo(() => new Map(data?.cards.map((c) => [c.id, c])), [data])
  const card = byId.get(order[idx])

  const setFilter = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }
  const go = (i: number) => { setIdx(Math.max(0, Math.min(order.length - 1, i))); setFlipped(false) }
  const mark = (known: boolean) => {
    if (!card) return
    setMarks((m) => ({ ...m, [card.id]: known ? 'known' : 'revise' }))
    if (!marks[card.id]) setReviewedNow((n) => n + 1)
    if (user) api(`/flashcards/${card.id}/review`, { json: { known } }).catch(() => {})
    if (idx < order.length - 1) go(idx + 1)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'SELECT') return
      if (e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) }
      else if (e.key === 'ArrowRight') go(idx + 1)
      else if (e.key === 'ArrowLeft') go(idx - 1)
      else if (e.key === '1') mark(true)
      else if (e.key === '2') mark(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (loading && !data) return <Spinner label="Loading flashcards…" />
  if (error || !data) return <ErrorState message={error ?? 'Could not load'} onRetry={reload} />

  const today = data.reviewedToday + reviewedNow
  const status = card ? marks[card.id] ?? card.status : 'new'
  const done = Object.keys(marks).length

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Flashcards</h1>
          <p className="text-sm text-muted">Tap a card to flip it. Be honest with yourself: “Need revision” cards come back later.</p>
        </div>
        <Card className="flex items-center gap-3 px-4 py-2.5">
          <Target className="size-5 text-primary" />
          <div className="w-32">
            <div className="text-xs text-muted">Today: {today}/{DAILY_TARGET} cards</div>
            <ProgressBar value={(100 * today) / DAILY_TARGET} tone={today >= DAILY_TARGET ? 'success' : 'primary'} className="mt-1" />
          </div>
        </Card>
      </header>

      <div className="flex flex-wrap gap-2">
        <select value={category} onChange={(e) => setFilter('category', e.target.value)} className="h-10 rounded-xl border border-border bg-surface px-3 text-sm" aria-label="Category">
          <option value="">All categories</option>
          {data.categories.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
        </select>
        <div className="flex rounded-xl border border-border bg-surface p-1 text-sm">
          <button onClick={() => setFilter('mode', '')} className={`rounded-lg px-3 py-1 ${mode === 'all' ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>All cards</button>
          <button onClick={() => setFilter('mode', 'revise')} disabled={!user} className={`rounded-lg px-3 py-1 disabled:opacity-50 ${mode === 'revise' ? 'bg-primary-soft font-semibold text-primary' : 'text-muted'}`}>Missed cards</button>
        </div>
        <Button variant="secondary" className="h-10" onClick={() => { setOrder(shuffled(order)); go(0) }}><Shuffle className="size-4" />Shuffle</Button>
      </div>

      {!card ? (
        <Card className="p-6">
          {mode === 'revise'
            ? <EmptyState title="No cards need revision 🎉">Cards you mark “Need revision” will appear here.</EmptyState>
            : <EmptyState title="No cards in this category yet" />}
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Card {idx + 1} of {order.length}</span>
            <span className="flex items-center gap-2"><Badge tone="accent">{card.category}</Badge>
              {status !== 'new' && <Badge tone={status === 'known' ? 'success' : 'warning'}>{status === 'known' ? 'Known' : 'Needs revision'}</Badge>}</span>
          </div>

          <button onClick={() => setFlipped((f) => !f)} className="block w-full [perspective:1200px]" aria-label={flipped ? 'Show question side' : 'Show answer side'}>
            <motion.div className="relative h-72 w-full [transform-style:preserve-3d] sm:h-80" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.5, ease: 'easeInOut' }}>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-3xl border border-border bg-gradient-to-br from-primary-soft to-surface p-8 text-center shadow-card [backface-visibility:hidden]">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Question</span>
                <p className="text-xl font-bold sm:text-2xl">{card.front}</p>
                <span className="text-xs text-muted">Tap or press Space to flip</span>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-3xl border border-border bg-surface p-8 text-center shadow-card [backface-visibility:hidden] [transform:rotateY(180deg)]">
                <span className="text-xs font-semibold uppercase tracking-wide text-success">Answer</span>
                <p className="text-lg leading-relaxed sm:text-xl">{card.back}</p>
              </div>
            </motion.div>
          </button>

          <div className="flex items-center gap-2">
            <button onClick={() => go(idx - 1)} disabled={idx === 0} className="grid size-11 place-items-center rounded-xl border border-border bg-surface disabled:opacity-40" aria-label="Previous card"><ChevronLeft className="size-5" /></button>
            <Button variant="secondary" className="flex-1 border-warning/40 text-warning" onClick={() => mark(false)}><X className="size-4" />Need revision</Button>
            <Button className="flex-1 !bg-success !text-white" onClick={() => mark(true)}><Check className="size-4" />Know it</Button>
            <button onClick={() => go(idx + 1)} disabled={idx === order.length - 1} className="grid size-11 place-items-center rounded-xl border border-border bg-surface disabled:opacity-40" aria-label="Next card"><ChevronRight className="size-5" /></button>
          </div>
          <p className="text-center text-xs text-muted">Keys: Space flip · 1 know it · 2 need revision · ← → move</p>

          {done > 0 && idx === order.length - 1 && marks[card.id] && (
            <Card className="flex flex-wrap items-center gap-3 p-4">
              <span className="flex-1 text-sm">Deck done! {Object.values(marks).filter((m) => m === 'known').length} known, {Object.values(marks).filter((m) => m === 'revise').length} to revise.</span>
              <Button variant="secondary" onClick={() => { setOrder(shuffled(order)); go(0); setMarks({}) }}><RotateCcw className="size-4" />Go again</Button>
              {user && <Button onClick={() => setFilter('mode', 'revise')}>Review missed cards</Button>}
            </Card>
          )}
          {!user && <p className="text-center text-sm text-muted"><Link to="/signup" className="font-semibold text-primary">Sign up</Link> to remember which cards you've mastered.</p>}
        </>
      )}
    </div>
  )
}
