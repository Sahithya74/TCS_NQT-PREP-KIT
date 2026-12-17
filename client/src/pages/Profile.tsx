import { BookOpen, CheckCircle2, ClipboardCheck, LogOut, Moon, Shield, Sun, Trash2, UserRound } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { usePrefs } from '../components/lesson/LessonPlayer'
import { Badge } from '../components/ui/Badge'
import { Button, LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field } from '../components/ui/Field'
import { EmptyState, ErrorState, Spinner } from '../components/ui/States'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { useAuth, type User } from '../store/auth'
import { useBookmarks } from '../store/bookmarks'
import { useTheme } from '../store/theme'

const GOALS = [15, 30, 45, 60, 90, 120]
const RATES = [0.75, 1, 1.25, 1.5]

interface SavedLesson { id: number; title: string; topicSlug: string; subjectSlug: string; subjectTitle: string }
interface Attempt { id: number; label: string; score: number; total: number; secondsTaken: number; createdAt: string }

function Section({ title, icon, children, note }: { title: string; icon: ReactNode; children: ReactNode; note?: string }) {
  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 font-semibold"><span className="text-primary">{icon}</span>{title}</h2>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  )
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5">
      <span className="text-sm">{label}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-primary' : 'bg-surface-2 ring-1 ring-border'}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  )
}

function DevicePrefs() {
  const { theme, toggle } = useTheme()
  const prefs = usePrefs()
  return (
    <Section title="Preferences" icon={theme === 'dark' ? <Moon className="size-5" /> : <Sun className="size-5" />} note="Saved on this device.">
      <Toggle label="Dark mode" checked={theme === 'dark'} onChange={toggle} />
      <Toggle label="Show lesson captions" checked={prefs.captions} onChange={(captions) => prefs.set({ captions })} />
      <div className="flex items-center justify-between gap-3 py-1.5">
        <span className="text-sm" id="rate-label">Narration speed</span>
        <div className="flex rounded-lg bg-surface-2 p-0.5 text-xs" role="group" aria-labelledby="rate-label">
          {RATES.map((r) => (
            <button key={r} type="button" onClick={() => prefs.set({ rate: r })} aria-pressed={prefs.rate === r}
              className={`rounded-md px-2.5 py-1 font-medium ${prefs.rate === r ? 'bg-surface text-text shadow-sm' : 'text-muted'}`}>{r}×</button>
          ))}
        </div>
      </div>
    </Section>
  )
}

function AccountForm({ user }: { user: User }) {
  const setUser = useAuth((s) => s.setUser)
  const [name, setName] = useState(user.name)
  const [goal, setGoal] = useState(user.dailyGoalMinutes)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const dirty = name.trim() !== user.name || goal !== user.dailyGoalMinutes
  const nameError = name.trim().length < 2 ? 'Name must be at least 2 characters' : undefined

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (nameError || !dirty) return
    setSaving(true); setMsg(null)
    try {
      const r = await api<{ user: User }>('/auth/me', { method: 'PATCH', json: { name: name.trim(), dailyGoalMinutes: goal } })
      setUser(r.user)
      setMsg({ ok: true, text: 'Saved' })
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message })
    } finally { setSaving(false) }
  }

  return (
    <Section title="Account" icon={<UserRound className="size-5" />}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} error={name !== user.name ? nameError : undefined} maxLength={100} autoComplete="name" />
        <div>
          <div className="mb-1 text-sm font-medium">Email</div>
          <div className="text-sm text-muted">{user.email} {user.role === 'admin' && <Badge tone="primary">Admin</Badge>}</div>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Daily study goal</legend>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <button key={g} type="button" onClick={() => setGoal(g)} aria-pressed={goal === g}
                className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition ${goal === g ? 'border-primary bg-primary-soft text-primary' : 'border-border hover:border-primary'}`}>
                {g} min
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving} disabled={!dirty || !!nameError}>Save changes</Button>
          {msg && <span role="status" className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.ok && <CheckCircle2 className="mr-1 inline size-4" />}{msg.text}</span>}
        </div>
      </form>
    </Section>
  )
}

function SavedLessons() {
  const { data, error, loading, reload } = useFetch<{ lessons: SavedLesson[] }>('/bookmarks')
  const toggle = useBookmarks((s) => s.toggle)
  const [removed, setRemoved] = useState<Set<number>>(new Set())
  const lessons = data?.lessons.filter((l) => !removed.has(l.id)) ?? []
  return (
    <Section title="Saved lessons" icon={<BookOpen className="size-5" />}>
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : lessons.length ? (
        <ul className="divide-y divide-border">
          {lessons.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
              <Link to={`/lesson/${l.id}`} className="min-w-0 hover:text-primary">
                <div className="truncate font-medium">{l.title}</div>
                <div className="text-xs text-muted">{l.subjectTitle}</div>
              </Link>
              <button onClick={() => { void toggle('lesson', l.id); setRemoved((s) => new Set(s).add(l.id)) }}
                className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Remove ${l.title} from saved`}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">Use “Save lesson” on any lesson to keep it here.</p>}
    </Section>
  )
}

function TestHistory() {
  const { data, error, loading, reload } = useFetch<{ attempts: Attempt[] }>('/tests/attempts')
  return (
    <Section title="Test history" icon={<ClipboardCheck className="size-5" />} note="Your last 50 tests.">
      {loading && !data ? <Spinner /> : error ? <ErrorState message={error} onRetry={reload} /> : data?.attempts.length ? (
        <ul className="max-h-96 divide-y divide-border overflow-auto">
          {data.attempts.map((a) => {
            const pct = a.total ? Math.round((100 * a.score) / a.total) : 0
            return (
              <li key={a.id}>
                <Link to={`/tests/result/${a.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-primary">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{a.label}</div>
                    <div className="text-xs text-muted">{new Date(a.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · {Math.max(1, Math.round(a.secondsTaken / 60))} min</div>
                  </div>
                  <Badge tone={pct >= 80 ? 'success' : pct >= 50 ? 'accent' : 'danger'}>{a.score}/{a.total}</Badge>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : <p className="text-sm text-muted">No tests yet. <Link to="/tests" className="font-semibold text-primary">Take one</Link></p>}
    </Section>
  )
}

export default function Profile() {
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Profile</h1>
          <p className="mt-1 text-muted">Your account, study goal and preferences.</p>
        </div>
        {user && (
          <div className="flex gap-2">
            {user.role === 'admin' && <LinkButton to="/admin" variant="secondary"><Shield className="size-4" />Admin</LinkButton>}
            <Button variant="secondary" onClick={() => { logout(); navigate('/') }}><LogOut className="size-4" />Log out</Button>
          </div>
        )}
      </header>

      {!user ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-6">
            <EmptyState title="You're studying as a guest">
              Create a free account to save progress, test history and bookmarks. <Link to="/signup" className="font-semibold text-primary">Sign up</Link>
            </EmptyState>
          </Card>
          <DevicePrefs />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <AccountForm key={user.id} user={user} />
            <DevicePrefs />
          </div>
          <div className="space-y-4">
            <SavedLessons />
            <TestHistory />
          </div>
        </div>
      )}
    </div>
  )
}
