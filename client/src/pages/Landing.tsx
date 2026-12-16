import { motion } from 'framer-motion'
import { BookOpenCheck, Clock3, Headphones, LineChart, Sparkles, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/layout/AppShell'
import { Mascot } from '../components/Mascot'
import { LinkButton } from '../components/ui/Button'
import { useAuth } from '../store/auth'

const FEATURES = [
  { icon: Clock3, title: '2–3 minute lessons', text: 'One idea per scene. Short animated lessons you can finish between classes.' },
  { icon: Headphones, title: 'Narrated with captions', text: 'Listen, read along, slow it down or replay a step whenever you need.' },
  { icon: Target, title: 'Practice right after', text: 'Every lesson ends with questions and step-by-step explanations.' },
  { icon: BookOpenCheck, title: 'Tests and full mocks', text: 'Topic tests up to a timed full mock built on the published pattern.' },
  { icon: Sparkles, title: 'Smart revision', text: 'Your mistakes and weak topics are collected for you automatically.' },
  { icon: LineChart, title: 'See your progress', text: 'Streaks, accuracy and subject-wise progress, all in one place.' },
]

export default function Landing() {
  const user = useAuth((s) => s.user)
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? <LinkButton to="/dashboard">Go to dashboard</LinkButton> : (
            <>
              <LinkButton to="/login" variant="ghost">Log in</LinkButton>
              <LinkButton to="/signup">Sign up free</LinkButton>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 md:grid-cols-[1.2fr_1fr] md:pt-16">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            100% free · no locked lessons
          </span>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Prepare for TCS NQT<br /><span className="text-primary">from absolute zero.</span>
          </h1>
          <p className="mt-4 max-w-lg text-lg text-muted">
            Short, friendly animated lessons explain <em>why</em> each formula works. Practise right after, test yourself, and let revision find your weak spots.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton to="/dashboard" className="h-12 px-6 text-base">Start learning free</LinkButton>
            {!user && <LinkButton to="/signup" variant="secondary" className="h-12 px-6 text-base">Create account</LinkButton>}
          </div>
          <p className="mt-3 text-sm text-muted">Try lessons as a guest. Sign up only when you want to save progress.</p>
        </motion.div>
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, delay: 0.1 }}
          className="relative mx-auto grid aspect-square w-full max-w-sm place-items-center rounded-[2rem] bg-gradient-to-br from-primary-soft to-accent-soft">
          <Mascot size={190} mood="excited" />
          <div className="absolute left-4 top-6 rounded-2xl bg-surface px-3 py-2 text-sm font-semibold shadow-card">80 / 100 = <span className="text-primary">80%</span></div>
          <div className="absolute bottom-8 right-4 rounded-2xl bg-surface px-3 py-2 font-mono text-sm shadow-card">for i in 1..3 ✓</div>
        </motion.div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: I, title, text }) => (
            <div key={title} className="rounded-2xl border border-border bg-surface p-5">
              <I className="size-6 text-primary" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-center text-xs text-muted">
          Independent study platform, not affiliated with TCS. All practice questions are original. Always check the latest official TCS notification for exam details.
        </p>
        <p className="mt-2 text-center text-xs"><Link to="/learn" className="text-primary hover:underline">Browse the full syllabus →</Link></p>
      </section>
    </div>
  )
}
