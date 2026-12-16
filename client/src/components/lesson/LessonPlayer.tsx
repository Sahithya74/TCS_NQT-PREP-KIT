import { AnimatePresence, motion } from 'framer-motion'
import {
  Captions, ChevronLeft, ChevronRight, FileText, Pause, Play, RotateCcw, ScrollText, Target, Volume2, VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Mascot } from '../Mascot'
import { Button, LinkButton } from '../ui/Button'
import { pickVoice, speak, ttsAvailable } from './narrator'
import { SceneView, sceneTitle } from './scenes'
import type { Lesson } from './types'

interface Prefs { rate: number; volume: number; captions: boolean; voiceName: string | null; set: (p: Partial<Prefs>) => void }
export const usePrefs = create<Prefs>()(persist((set) => ({ rate: 1, volume: 1, captions: true, voiceName: null, set: (p) => set(p) }), { name: 'nqt-lesson-prefs' }))

const RATES = [0.75, 1, 1.25, 1.5]

function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!ttsAvailable()) return
    const load = () => setVoices(window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en')))
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])
  return voices
}

interface Props {
  lesson: Lesson
  startScene?: number
  onSceneChange?: (scene: number) => void
  onComplete?: () => void
  practiceTo?: string
  notesTo: string
}

export function LessonPlayer({ lesson, startScene = 0, onSceneChange, onComplete, practiceTo, notesTo }: Props) {
  const scenes = lesson.scenes
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro')
  const [scene, setScene] = useState(0)
  const [seg, setSeg] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [nonce, setNonce] = useState(0)
  const [showTranscript, setShowTranscript] = useState(false)
  const prefs = usePrefs()
  const voices = useVoices()
  const voice = useMemo(() => voices.find((v) => v.name === prefs.voiceName) ?? pickVoice(voices), [voices, prefs.voiceName])

  const cur = scenes[scene]
  const segTotal = useMemo(() => scenes.reduce((a, s) => a + s.narration.length, 0), [scenes])
  const segDone = useMemo(() => scenes.slice(0, scene).reduce((a, s) => a + s.narration.length, 0) + seg, [scenes, scene, seg])

  const onSceneChangeRef = useRef(onSceneChange)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onSceneChangeRef.current = onSceneChange; onCompleteRef.current = onComplete })

  const goTo = useCallback((i: number, s = 0) => {
    if (i >= scenes.length) {
      setPhase('done')
      setPlaying(false)
      onCompleteRef.current?.()
      return
    }
    const next = Math.max(0, i)
    setScene(next)
    setSeg(s)
    setNonce((n) => n + 1)
    onSceneChangeRef.current?.(next)
  }, [scenes.length])

  // Narration loop: speak the current segment, then advance segment → scene.
  useEffect(() => {
    if (phase !== 'playing' || !playing) return
    const sc = scenes[scene]
    const text = sc?.narration[seg]
    if (!text) return
    return speak(text, { rate: prefs.rate, volume: prefs.volume, voice, audioUrl: sc.audio?.[seg] }, () => {
      if (seg < sc.narration.length - 1) setSeg(seg + 1)
      else if (sc.type === 'checkpoint') setPlaying(false) // wait for the learner's answer
      else goTo(scene + 1)
    })
  }, [phase, playing, scene, seg, nonce, prefs.rate, prefs.volume, voice, scenes, goTo])

  const start = (from = 0) => { setPhase('playing'); goTo(from); setPlaying(true) }
  const toggle = () => {
    if (phase === 'intro') return start(startScene)
    if (phase === 'done') return start(0)
    setPlaying((p) => !p)
  }
  const replayScene = () => { if (phase === 'playing') { setSeg(0); setNonce((n) => n + 1); setPlaying(true) } }
  const next = () => {
    if (phase !== 'playing') return
    if (seg < cur.narration.length - 1) { setSeg(seg + 1); setNonce((n) => n + 1) } else goTo(scene + 1)
  }
  const prev = () => { if (phase === 'playing') goTo(seg > 0 ? scene : scene - 1) }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(t.tagName) && e.key === ' ') return
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle() }
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'c') prefs.set({ captions: !prefs.captions })
      else if (e.key === 'r') replayScene()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const caption = phase === 'playing' ? cur.narration[seg] : null

  return (
    <div className="space-y-3">
      {/* Stage */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary-soft/70 via-bg to-accent-soft/70">
        <div className="flex min-h-[460px] flex-col p-4 pb-24 sm:min-h-[480px] sm:p-8 sm:pb-24">
          {phase === 'intro' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="m-auto flex max-w-md flex-col items-center gap-4 text-center">
              <Mascot size={130} mood="excited" />
              <h1 className="text-2xl font-bold sm:text-3xl">{lesson.title}</h1>
              <p className="text-muted">{lesson.summary}</p>
              <p className="text-sm text-muted">{scenes.length} short scenes · about {Math.max(1, Math.round(lesson.durationSec / 60))} min</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => start(startScene)} className="h-12 px-6 text-base"><Play className="size-5" />{startScene > 0 ? `Resume from scene ${startScene + 1}` : 'Play lesson'}</Button>
                {startScene > 0 && <Button variant="secondary" onClick={() => start(0)} className="h-12">Start over</Button>}
              </div>
              {!ttsAvailable() && <p className="text-xs text-warning">Your browser can't read aloud, so captions will advance on their own.</p>}
            </motion.div>
          )}

          {phase === 'playing' && (
            <>
              <div className="mb-4 flex items-center gap-3">
                <Mascot size={52} talking={playing && cur.type !== 'checkpoint'} mood={cur.type === 'explain' ? cur.mood : cur.type === 'checkpoint' ? 'thinking' : 'happy'} />
                <div className="text-xs font-semibold uppercase tracking-wide text-muted">Scene {scene + 1} of {scenes.length}</div>
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={scene} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3 }}
                  className="flex flex-1 items-center">
                  <SceneView scene={cur} step={seg} onCheckpointDone={() => { goTo(scene + 1); setPlaying(true) }} />
                </motion.div>
              </AnimatePresence>
            </>
          )}

          {phase === 'done' && (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="m-auto flex max-w-md flex-col items-center gap-4 text-center">
              <Mascot size={120} mood="excited" />
              <h2 className="text-2xl font-bold">Lesson complete! 🎉</h2>
              <div className="w-full rounded-2xl bg-surface p-4 text-left shadow-card">
                <div className="mb-2 text-sm font-semibold text-muted">You covered</div>
                <ul className="space-y-1 text-sm">
                  {scenes.filter((s) => s.type !== 'checkpoint').map((s, i) => <li key={i} className="flex gap-2"><span className="text-success">✓</span>{sceneTitle(s)}</li>)}
                </ul>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {practiceTo && <LinkButton to={practiceTo}><Target className="size-4" />Practise now</LinkButton>}
                <LinkButton to={notesTo} variant="secondary"><FileText className="size-4" />Read notes</LinkButton>
                <Button variant="ghost" onClick={() => start(0)}><RotateCcw className="size-4" />Replay</Button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Captions */}
        <AnimatePresence>
          {prefs.captions && caption && (
            <motion.div key={caption} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="absolute inset-x-3 bottom-3 mx-auto max-w-3xl rounded-2xl bg-[#14102a]/88 px-4 py-2.5 text-center text-[15px] leading-snug text-white sm:bottom-4 sm:text-base" aria-live="polite">
              {caption}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Scene progress: one segment per scene, sized by its narration length */}
      <div className="flex gap-1" aria-label="Lesson progress">
        {scenes.map((s, i) => {
          const fill = phase === 'done' || i < scene ? 100 : i === scene && phase === 'playing' ? (100 * (seg + (playing ? 0.5 : 0))) / s.narration.length : 0
          return (
            <button key={i} onClick={() => (phase === 'intro' ? start(i) : (setPhase('playing'), goTo(i)))} title={sceneTitle(s)}
              className="group h-2.5 overflow-hidden rounded-full bg-surface-2 py-0" style={{ flex: s.narration.length }} aria-label={`Go to scene ${i + 1}: ${sceneTitle(s)}`}>
              <div className={`h-full rounded-full transition-[width] duration-500 ${s.type === 'checkpoint' ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${fill}%` }} />
            </button>
          )
        })}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-2">
        <button onClick={prev} disabled={phase !== 'playing'} className="grid size-11 place-items-center rounded-xl hover:bg-surface-2 disabled:opacity-40" aria-label="Previous (←)"><ChevronLeft className="size-5" /></button>
        <button onClick={toggle} className="grid size-11 place-items-center rounded-xl bg-primary text-on-primary hover:bg-primary-hover" aria-label={playing ? 'Pause (space)' : 'Play (space)'}>
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <button onClick={next} disabled={phase !== 'playing'} className="grid size-11 place-items-center rounded-xl hover:bg-surface-2 disabled:opacity-40" aria-label="Next step (→)"><ChevronRight className="size-5" /></button>
        <button onClick={replayScene} disabled={phase !== 'playing'} className="grid size-11 place-items-center rounded-xl hover:bg-surface-2 disabled:opacity-40" aria-label="Replay this scene (r)" title="Replay this explanation"><RotateCcw className="size-5" /></button>
        <span className="hidden text-xs tabular-nums text-muted sm:inline">{phase === "done" ? segTotal : Math.min(segDone + 1, segTotal)}/{segTotal}</span>

        <div className="ml-auto flex flex-wrap items-center gap-1">
          <button onClick={() => prefs.set({ volume: prefs.volume === 0 ? 1 : 0 })} className="grid size-10 place-items-center rounded-xl hover:bg-surface-2" aria-label={prefs.volume === 0 ? 'Unmute' : 'Mute'}>
            {prefs.volume === 0 ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <input type="range" min={0} max={1} step={0.1} value={prefs.volume} onChange={(e) => prefs.set({ volume: Number(e.target.value) })} className="hidden w-20 accent-[var(--primary)] sm:block" aria-label="Volume" />
          <select value={prefs.rate} onChange={(e) => prefs.set({ rate: Number(e.target.value) })} className="h-10 rounded-xl border border-border bg-surface px-2 text-sm font-semibold" aria-label="Playback speed">
            {RATES.map((r) => <option key={r} value={r}>{r}×</option>)}
          </select>
          <button onClick={() => prefs.set({ captions: !prefs.captions })} className={`grid size-10 place-items-center rounded-xl ${prefs.captions ? 'bg-primary-soft text-primary' : 'hover:bg-surface-2'}`} aria-pressed={prefs.captions} aria-label="Captions (c)"><Captions className="size-5" /></button>
          <button onClick={() => setShowTranscript((v) => !v)} className={`grid size-10 place-items-center rounded-xl ${showTranscript ? 'bg-primary-soft text-primary' : 'hover:bg-surface-2'}`} aria-pressed={showTranscript} aria-label="Transcript"><ScrollText className="size-5" /></button>
          {voices.length > 1 && (
            <select value={voice?.name ?? ''} onChange={(e) => prefs.set({ voiceName: e.target.value })} className="h-10 max-w-36 rounded-xl border border-border bg-surface px-2 text-sm" aria-label="Narrator voice">
              {voices.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/Microsoft |Google |Online \(Natural\) - /g, '')}</option>)}
            </select>
          )}
        </div>
      </div>

      {showTranscript && (
        <div className="max-h-80 space-y-4 overflow-y-auto rounded-2xl border border-border bg-surface p-4">
          {scenes.map((s, i) => (
            <div key={i}>
              <div className="mb-1 text-sm font-semibold">{i + 1}. {sceneTitle(s)}</div>
              <div className="space-y-1">
                {s.narration.map((t, j) => (
                  <button key={j} onClick={() => { setPhase('playing'); goTo(i, j) }}
                    className={`block w-full rounded-lg px-2 py-1 text-left text-sm ${phase === 'playing' && i === scene && j === seg ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-text'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
