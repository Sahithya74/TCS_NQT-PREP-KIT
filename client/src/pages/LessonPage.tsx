import { ChevronLeft, Clapperboard, Sparkles } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookmarkButton } from '../components/BookmarkButton'
import { LessonPlayer } from '../components/lesson/LessonPlayer'
import type { Lesson } from '../components/lesson/types'
import { ErrorState, Spinner } from '../components/ui/States'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'

interface Resp { lesson: Lesson; progress: { lastScene: number; completed: boolean } | null }

export default function LessonPage() {
  const { id } = useParams()
  const user = useAuth((s) => s.user)
  const { data, error, loading, reload } = useFetch<Resp>(`/lessons/${id}`)
  const [mode, setMode] = useState<'animated' | 'video'>('animated')
  const lastSave = useRef(Date.now())

  const save = useCallback((lastScene: number, completed: boolean) => {
    if (!user) return
    const secondsSpent = Math.min(600, Math.round((Date.now() - lastSave.current) / 1000))
    lastSave.current = Date.now()
    api(`/lessons/${id}/progress`, { json: { lastScene, completed, secondsSpent } }).catch(() => { /* progress is best-effort */ })
  }, [id, user])

  if (loading && !data) return <Spinner label="Loading lesson…" />
  if (error || !data) return <ErrorState message={error ?? 'Lesson not found'} onRetry={reload} />
  const { lesson, progress } = data
  const topicPath = `/learn/${lesson.subjectSlug}/${lesson.topicSlug}`
  const startScene = progress && !progress.completed ? Math.min(progress.lastScene, lesson.scenes.length - 1) : 0

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={topicPath} className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ChevronLeft className="size-4" /> {lesson.topicTitle}</Link>
        <div className="flex items-center gap-3 text-sm">
          {lesson.videoUrl && (
            <div className="flex rounded-xl border border-border bg-surface p-1">
              <button onClick={() => setMode('animated')} className={`flex items-center gap-1 rounded-lg px-3 py-1.5 ${mode === 'animated' ? 'bg-primary-soft text-primary' : 'text-muted'}`}><Sparkles className="size-4" />Animated</button>
              <button onClick={() => setMode('video')} className={`flex items-center gap-1 rounded-lg px-3 py-1.5 ${mode === 'video' ? 'bg-primary-soft text-primary' : 'text-muted'}`}><Clapperboard className="size-4" />Video</button>
            </div>
          )}
          <BookmarkButton kind="lesson" refId={lesson.id} label="Save lesson" />
          <Link to={topicPath} className="text-primary hover:underline">Skip to notes</Link>
        </div>
      </div>

      {mode === 'video' && lesson.videoUrl ? (
        <video src={lesson.videoUrl} controls className="aspect-video w-full rounded-3xl bg-black" />
      ) : (
        <LessonPlayer
          lesson={lesson}
          startScene={startScene}
          onSceneChange={(s) => save(s, false)}
          onComplete={() => save(lesson.scenes.length - 1, true)}
          practiceTo={`/practice/${lesson.subjectSlug}/${lesson.topicSlug}`}
          notesTo={topicPath}
        />
      )}

      {!user && (
        <p className="text-center text-sm text-muted">
          You're learning as a guest. <Link to="/signup" className="font-semibold text-primary hover:underline">Sign up free</Link> to save your progress and streak.
        </p>
      )}
      <p className="text-center text-xs text-muted">Shortcuts: Space play/pause · ← → step · R replay scene · C captions</p>
    </div>
  )
}
