import { create } from 'zustand'
import { api } from '../lib/api'

type Kind = 'lesson' | 'question' | 'topic'
interface BookmarkState {
  keys: Set<string>
  loadedFor: number | null
  load: (userId: number) => Promise<void>
  toggle: (kind: Kind, refId: number) => Promise<void>
}

/** Bookmarks for the logged-in student, loaded once and updated optimistically. */
export const useBookmarks = create<BookmarkState>((set, get) => ({
  keys: new Set(),
  loadedFor: null,
  load: async (userId) => {
    if (get().loadedFor === userId) return
    set({ loadedFor: userId })
    try {
      const r = await api<{ keys: string[] }>('/bookmarks')
      set({ keys: new Set(r.keys) })
    } catch { set({ loadedFor: null }) }
  },
  toggle: async (kind, refId) => {
    const key = `${kind}:${refId}`
    const had = get().keys.has(key)
    const next = new Set(get().keys)
    if (had) next.delete(key); else next.add(key)
    set({ keys: next })
    try {
      if (had) await api(`/bookmarks/${kind}/${refId}`, { method: 'DELETE' })
      else await api('/bookmarks', { json: { kind, refId } })
    } catch {
      const undo = new Set(get().keys)
      if (had) undo.add(key); else undo.delete(key)
      set({ keys: undo })
    }
  },
}))
