import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '../components/layout/AppShell'
import { Mascot } from '../components/Mascot'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field } from '../components/ui/Field'
import { api } from '../lib/api'
import { useAuth, type User } from '../store/auth'

function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Link to="/"><Logo /></Link>
          <Mascot size={84} />
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
        <Card className="p-6">{children}</Card>
      </div>
    </div>
  )
}

function useSubmit(fn: () => Promise<void>) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try { await fn() } catch (err) { setError((err as Error).message) } finally { setLoading(false) }
  }
  return { loading, error, onSubmit }
}

const Err = ({ msg }: { msg: string | null }) =>
  msg ? <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{msg}</p> : null

export function Login() {
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const setSession = useAuth((s) => s.setSession)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { loading, error, onSubmit } = useSubmit(async () => {
    const r = await api<{ token: string; user: User }>('/auth/login', { json: { email, password } })
    setSession(r.token, r.user)
    nav(from, { replace: true })
  })
  return (
    <AuthLayout title="Welcome back" subtitle="Log in to continue where you left off.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Err msg={error} />
        <Field label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="text-right text-sm"><Link to="/forgot-password" className="text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" loading={loading} className="w-full">Log in</Button>
        <p className="text-center text-sm text-muted">New here? <Link to="/signup" className="font-semibold text-primary hover:underline">Create a free account</Link></p>
        <p className="text-center text-sm"><Link to="/dashboard" className="text-muted hover:text-text">Continue as guest</Link></p>
      </form>
    </AuthLayout>
  )
}

export function Signup() {
  const nav = useNavigate()
  const setSession = useAuth((s) => s.setSession)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const { loading, error, onSubmit } = useSubmit(async () => {
    const r = await api<{ token: string; user: User }>('/auth/signup', { json: form })
    setSession(r.token, r.user)
    nav('/dashboard', { replace: true })
  })
  return (
    <AuthLayout title="Create your free account" subtitle="Save progress, streaks, bookmarks and test history.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Err msg={error} />
        <Field label="Your name" name="name" autoComplete="name" required minLength={2} value={form.name} onChange={set('name')} />
        <Field label="Email" name="email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={set('password')} placeholder="At least 8 characters" />
        <Button type="submit" loading={loading} className="w-full">Sign up</Button>
        <p className="text-center text-sm text-muted">Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Log in</Link></p>
      </form>
    </AuthLayout>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const { loading, error, onSubmit } = useSubmit(async () => {
    const r = await api<{ message: string }>('/auth/forgot-password', { json: { email } })
    setDone(r.message)
  })
  return (
    <AuthLayout title="Reset your password" subtitle="Enter the email you signed up with.">
      {done ? (
        <div className="space-y-4 text-center">
          <p className="rounded-xl bg-success-soft px-3 py-2 text-sm text-success">{done}</p>
          <Link to="/login" className="text-sm font-semibold text-primary hover:underline">Back to log in</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Err msg={error} />
          <Field label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" loading={loading} className="w-full">Send reset link</Button>
          <p className="text-center text-sm"><Link to="/login" className="text-muted hover:text-text">Back to log in</Link></p>
        </form>
      )}
    </AuthLayout>
  )
}
