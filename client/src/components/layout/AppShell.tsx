import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, BookOpen, Home, Layers, LogIn, LogOut, Moon, RotateCcw, Shield, Sun, Terminal, Timer, User,
} from 'lucide-react'
import { useAuth } from '../../store/auth'
import { ErrorBoundary } from '../ErrorBoundary'
import { useTheme } from '../../store/theme'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/tests', label: 'Tests', icon: Timer },
  { to: '/coding', label: 'Coding Lab', icon: Terminal },
  { to: '/flashcards', label: 'Flashcards', icon: Layers },
  { to: '/revision', label: 'Revision', icon: RotateCcw },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
]
const MOBILE = [NAV[0], NAV[1], NAV[2], NAV[5], { to: '/profile', label: 'Profile', icon: User }]

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold tracking-tight">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span>NQT <span className="text-primary">PrepVerse</span></span>
    </span>
  )
}

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  return (
    <button onClick={toggle} className="grid size-10 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text"
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
      {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  )
}

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 h-11 text-sm font-medium transition-colors ${isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-text'}`

export function AppShell() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const { pathname } = useLocation()
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-surface px-4 py-5 lg:flex">
        <NavLink to="/dashboard" className="px-2"><Logo /></NavLink>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Main">
          {NAV.map(({ to, label, icon: I }) => (
            <NavLink key={to} to={to} className={linkCls}><I className="size-5" />{label}</NavLink>
          ))}
          {user?.role === 'admin' && <NavLink to="/admin" className={linkCls}><Shield className="size-5" />Admin</NavLink>}
        </nav>
        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <NavLink to="/profile" className="flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-surface-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                {user ? user.name[0].toUpperCase() : 'G'}
              </span>
              <span className="truncate text-sm font-medium">{user ? user.name : 'Guest'}</span>
            </NavLink>
            <ThemeToggle />
          </div>
          {user ? (
            <button onClick={() => { logout(); nav('/') }} className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted hover:bg-surface-2 hover:text-text">
              <LogOut className="size-4" /> Log out
            </button>
          ) : (
            <NavLink to="/login" className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-primary hover:bg-primary-soft">
              <LogIn className="size-4" /> Log in to save progress
            </NavLink>
          )}
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur lg:hidden">
          <NavLink to="/dashboard"><Logo /></NavLink>
          <ThemeToggle />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
          <ErrorBoundary resetKey={pathname}><Outlet /></ErrorBoundary>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Main">
        {MOBILE.map(({ to, label, icon: I }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-primary' : 'text-muted'}`}>
            <I className="size-5" />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
