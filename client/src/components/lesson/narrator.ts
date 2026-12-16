/**
 * Speaks one narration segment and calls onEnd exactly once when it finishes.
 * Order of preference: recorded audio (if provided) → browser speech synthesis
 * → a silent timer based on reading pace (so lessons still advance with captions).
 * Narration text is plain data; this module never depends on UI components.
 */

export interface SpeakOptions {
  rate: number
  volume: number
  voice?: SpeechSynthesisVoice | null
  audioUrl?: string
}

/** Make symbols read naturally: "20% × 50 = 10" → "20 percent times 50 equals 10". */
export function forSpeech(text: string) {
  return text
    .replace(/(\d)\s*%/g, '$1 percent')
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/\s=\s/g, ' equals ')
    .replace(/²/g, ' squared')
    .replace(/³/g, ' cubed')
    .replace(/−/g, ' minus ')
    .replace(/→/g, ', ')
    .replace(/₹\s?(\d[\d,]*)/g, '$1 rupees')
    .replace(/\s+/g, ' ')
    .trim()
}

export const estimateMs = (text: string, rate: number) =>
  Math.max(1600, (text.split(/\s+/).length / 2.6) * 1000 / rate)

export const ttsAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function speak(text: string, opts: SpeakOptions, onEnd: () => void): () => void {
  let finished = false
  let cancelled = false
  const timers: number[] = []
  let audio: HTMLAudioElement | null = null

  const done = () => {
    if (finished || cancelled) return
    finished = true
    timers.forEach(clearTimeout)
    onEnd()
  }
  const timerFallback = () => timers.push(window.setTimeout(done, estimateMs(text, opts.rate)))

  const useTts = () => {
    if (!ttsAvailable() || opts.volume === 0) return timerFallback()
    const u = new SpeechSynthesisUtterance(forSpeech(text))
    u.rate = opts.rate
    u.volume = opts.volume
    u.lang = opts.voice?.lang ?? 'en-IN'
    if (opts.voice) u.voice = opts.voice
    u.onend = done
    u.onerror = (e) => {
      if (e.error === 'interrupted' || e.error === 'canceled') return
      done()
    }
    // Some browsers occasionally never fire onend; never let the lesson get stuck.
    timers.push(window.setTimeout(done, estimateMs(text, opts.rate) * 2 + 4000))
    window.speechSynthesis.cancel()
    timers.push(window.setTimeout(() => !cancelled && window.speechSynthesis.speak(u), 60))
  }

  if (opts.audioUrl) {
    audio = new Audio(opts.audioUrl)
    audio.playbackRate = opts.rate
    audio.volume = opts.volume
    audio.onended = done
    audio.onerror = () => { audio = null; useTts() }
    audio.play().catch(() => { audio = null; useTts() })
  } else {
    useTts()
  }

  return () => {
    cancelled = true
    timers.forEach(clearTimeout)
    if (audio) { audio.pause(); audio.src = '' }
    if (ttsAvailable()) window.speechSynthesis.cancel()
  }
}

/** Prefer a clear English voice: Indian English, then natural/neural voices, then any English. */
export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang === 'en-IN' ? 4 : 0) + (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google|microsoft/i.test(v.name) ? 1 : 0) + (v.localService ? 0 : 1)
  return en.sort((a, b) => score(b) - score(a))[0] ?? null
}
