/// <reference lib="webworker" />
/**
 * Runs student Python inside the browser with Pyodide (WebAssembly).
 * Lives in a Worker so an infinite loop can be stopped by terminating it.
 * Nothing here reaches our server.
 */
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'

type Pyodide = {
  setStdin: (o: { stdin: () => string | undefined }) => void
  setStdout: (o: { batched: (s: string) => void }) => void
  setStderr: (o: { batched: (s: string) => void }) => void
  runPythonAsync: (code: string, opts?: { globals?: unknown }) => Promise<unknown>
  globals: { get: (k: string) => () => unknown }
}

let ready: Promise<Pyodide> | null = null
const load = async () => {
  const mod = (await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`)) as { loadPyodide: (o: { indexURL: string }) => Promise<Pyodide> }
  return mod.loadPyodide({ indexURL: PYODIDE_URL })
}

self.onmessage = async (e: MessageEvent<{ id: number; type: 'init' | 'run'; code?: string; stdin?: string }>) => {
  const { id, type } = e.data
  try {
    ready ??= load()
    const py = await ready
    if (type === 'init') return self.postMessage({ id, ok: true })
    let out = '', err = ''
    let given = false
    py.setStdin({ stdin: () => { if (given) return undefined; given = true; return e.data.stdin ?? '' } })
    py.setStdout({ batched: (s) => { out += s + '\n' } })
    py.setStderr({ batched: (s) => { err += s + '\n' } })
    const t0 = performance.now()
    try {
      await py.runPythonAsync(e.data.code ?? '', { globals: py.globals.get('dict')() })
    } catch (ex) {
      // Keep the useful tail of the traceback (drop Pyodide's internal frames).
      const msg = String((ex as Error).message ?? ex)
      const i = msg.indexOf('File "<exec>"')
      err += i >= 0 ? msg.slice(i) : msg
    }
    self.postMessage({ id, ok: true, stdout: out, stderr: err.trim(), ms: Math.round(performance.now() - t0) })
  } catch (ex) {
    ready = null
    self.postMessage({ id, ok: false, error: 'Could not load the Python runtime. Check your internet connection. ' + String(ex) })
  }
}
