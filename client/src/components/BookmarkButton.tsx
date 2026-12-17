import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { useBookmarks } from '../store/bookmarks'

export function BookmarkButton({ kind, refId, label = 'Save', savedLabel = 'Saved' }: {
  kind: 'lesson' | 'question' | 'topic'; refId: number; label?: string; savedLabel?: string
}) {
  const user = useAuth((s) => s.user)
  const { keys, load, toggle } = useBookmarks()
  useEffect(() => { if (user) load(user.id) }, [user, load])
  if (!user) return <Link to="/login" className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm text-muted hover:bg-surface-2"><Bookmark className="size-4" />{label}</Link>
  const on = keys.has(`${kind}:${refId}`)
  return (
    <button onClick={() => toggle(kind, refId)} aria-pressed={on}
      className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors ${on ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-text'}`}>
      {on ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}{on ? savedLabel : label}
    </button>
  )
}
