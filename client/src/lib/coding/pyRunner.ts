export interface RunOutput { stdout: string; stderr: string; ms?: number; timedOut?: boolean }

const TIME_LIMIT_MS = 5000
let worker: Worker | null = null
let initialized: Promise<void> | null = null
let seq = 0

const fresh = () => {
  worker?.terminate()
  worker = new Worker(new URL('./pyWorker.ts', import.meta.url), { type: 'module' })
  initialized = null
}

function call<T>(msg: Record<string, unknown>, timeoutMs?: number): Promise<T> {
  if (!worker) fresh()
  const w = worker!
  const id = ++seq
  return new Promise<T>((resolve, reject) => {
    const timer = timeoutMs ? setTimeout(() => { w.removeEventListener('message', onMsg); fresh(); reject(new Error('TIMEOUT')) }, timeoutMs) : null
    const onMsg = (e: MessageEvent) => {
      if (e.data.id !== id) return
      w.removeEventListener('message', onMsg)
      if (timer) clearTimeout(timer)
      if (e.data.ok) resolve(e.data as T); else reject(new Error(e.data.error))
    }
    w.addEventListener('message', onMsg)
    w.postMessage({ id, ...msg })
  })
}

/** Loads Pyodide once (about 10 MB, cached by the browser afterwards). */
export function preparePython() {
  if (!worker) fresh()
  initialized ??= call<void>({ type: 'init' }).catch((e) => { initialized = null; throw e })
  return initialized
}

/** Runs code with the given stdin. A run that exceeds the time limit is stopped. */
export async function runPython(code: string, stdin: string): Promise<RunOutput> {
  await preparePython()
  try {
    return await call<RunOutput>({ type: 'run', code, stdin }, TIME_LIMIT_MS)
  } catch (e) {
    if ((e as Error).message === 'TIMEOUT') return { stdout: '', stderr: `Time limit exceeded (${TIME_LIMIT_MS / 1000} s). Check for an infinite loop.`, timedOut: true }
    throw e
  }
}

/** Output comparison that ignores trailing spaces and trailing blank lines. */
export const sameOutput = (a: string, b: string) => {
  const norm = (s: string) => s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trim()
  return norm(a) === norm(b)
}
