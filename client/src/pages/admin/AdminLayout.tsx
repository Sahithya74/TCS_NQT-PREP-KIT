import { ShieldAlert } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/States'
import { useAuth } from '../../store/auth'

const TABS = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/syllabus', label: 'Syllabus & notes' },
  { to: '/admin/lessons', label: 'Lessons' },
  { to: '/admin/questions', label: 'Questions' },
  { to: '/admin/mock', label: 'Mock test' },
  { to: '/admin/students', label: 'Students' },
]

/** Client-side gate for the admin area. The API enforces the same rule on every request. */
export default function AdminLayout() {
  const user = useAuth((s) => s.user)
  if (user?.role !== 'admin') {
    return (
      <Card className="mx-auto max-w-lg p-6">
        <EmptyState title="Admins only" icon={<ShieldAlert className="size-6" />}>This area is for platform administrators.</EmptyState>
      </Card>
    )
  }
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Admin</h1>
        <p className="mt-1 text-muted">Manage content and see how students are doing. Changes made here are kept when the seed script runs again.</p>
      </header>
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1" aria-label="Admin sections">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end}
            className={({ isActive }) => `whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition ${isActive ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-text'}`}>
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
