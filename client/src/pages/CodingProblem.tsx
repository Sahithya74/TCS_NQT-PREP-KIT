import '../lib/coding/monacoSetup'
import Editor from '@monaco-editor/react'
import { CheckCircle2, ChevronLeft, Lightbulb, Loader2, Play, Send, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, levelTone } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ErrorState, Spinner } from '../components/ui/States'
import { api } from '../lib/api'
import { preparePython, runPython, sameOutput, type RunOutput } from '../lib/coding/pyRunner'
import { useFetch } from '../lib/useFetch'
import { useAuth } from '../store/auth'
import { useTheme } from '../store/theme'

type Lang = 'python' | 'java' | 'c' | 'cpp'
interface Sample { input: string; output: string; explanation?: string }
interface Problem { slug: string; title: string; difficulty: 'easy' | 'medium' | 'hard'; tags: string[]; description: string; samples: Sample[]; hints: string[]; starter: Partial<Record<Lang, string>> | null }
interface TestRun { input: string; expected?: string; out: RunOutput; pass?: boolean }

const LANGS: { id: Lang; label: string; monaco: string }[] = [
  { id: 'python', label: 'Python', monaco: 'python' }, { id: 'java', label: 'Java', monaco: 'java' },
  { id: 'c', label: 'C', monaco: 'c' }, { id: 'cpp', label: 'C++', monaco: 'cpp' },
]
const TEMPLATE: Record<Lang, string> = {
  python: '# read input with input(), print the answer\n',
  java: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // read input and print the answer\n    }\n}\n',
  c: '#include <stdio.h>\n\nint main(void) {\n    // read input with scanf and print the answer\n    return 0;\n}\n',
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // read input with cin and print the answer\n    return 0;\n}\n',
}
const draftKey = (slug: string, lang: Lang) => `nqt-code:${slug}:${lang}`
const readDraft = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const writeDraft = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* storage unavailable */ } }

export default function CodingProblem() {
  const { slug = '' } = useParams()
  const user = useAuth((s) => s.user)
  const theme = useTheme((s) => s.theme)
  const { data, error, loading, reload } = useFetch<{ problem: Problem }>(`/coding/problems/${slug}`)
  const config = useFetch<{ serverExecution: boolean }>('/coding/config')
  const [lang, setLang] = useState<Lang>('python')
  const [code, setCode] = useState('')
  const [custom, setCustom] = useState('')
  const [useCustom, setUseCustom] = useState(false)
  const [busy, setBusy] = useState<null | 'loading' | 'run' | 'submit'>(null)
  const [runs, setRuns] = useState<TestRun[] | null>(null)
  const [verdict, setVerdict] = useState<null | { passed: boolean; executed: boolean }>(null)
  const [runError, setRunError] = useState<string | null>(null)
  const [hintsShown, setHintsShown] = useState(0)
  const [solution, setSolution] = useState<string | null>(null)

  const p = data?.problem
  const canRun = lang === 'python' || !!config.data?.serverExecution

  useEffect(() => {
    if (!p) return
    setCode(readDraft(draftKey(p.slug, lang)) ?? p.starter?.[lang] ?? TEMPLATE[lang])
    setRuns(null); setVerdict(null)
  }, [p, lang])
  useEffect(() => { if (p) setCustom(p.samples[0]?.input ?? '') }, [p])

  const exec = async (stdin: string): Promise<RunOutput> => {
    if (lang === 'python') return runPython(code, stdin)
    const r = await api<{ stdout: string; stderr: string; status: string }>('/coding/run', { json: { language: lang, code, stdin } })
    return { stdout: r.stdout, stderr: r.stderr || (r.status !== 'Accepted' ? r.status : '') }
  }

  const runTests = async (mode: 'run' | 'submit') => {
    if (!p) return
    setRunError(null); setVerdict(null)
    try {
      if (lang === 'python') { setBusy('loading'); await preparePython() }
      setBusy(mode)
      const cases = mode === 'run' && useCustom ? [{ input: custom }] : p.samples
      const results: TestRun[] = []
      for (const c of cases) {
        const out = await exec(c.input)
        results.push({ input: c.input, expected: 'output' in c ? c.output : undefined, out, pass: 'output' in c ? !out.stderr && sameOutput(out.stdout, c.output) : undefined })
        setRuns([...results])
        if (out.timedOut) break // the same code would time out on the remaining tests too
      }
      if (mode === 'submit') {
        const passed = results.every((r) => r.pass)
        setVerdict({ passed, executed: true })
        if (user) api('/coding/submissions', { json: { slug: p.slug, language: lang, code, passed, executed: true } }).catch(() => {})
      }
    } catch (e) { setRunError((e as Error).message) } finally { setBusy(null) }
  }

  const selfReview = async () => {
    if (!p) return
    setVerdict({ passed: false, executed: false })
    if (user) api('/coding/submissions', { json: { slug: p.slug, language: lang, code, passed: false, executed: false } }).catch(() => {})
    if (!solution) setSolution((await api<{ solution: string }>(`/coding/problems/${p.slug}/solution`)).solution)
  }

  if (loading && !data) return <Spinner label="Loading problem…" />
  if (error || !p) return <ErrorState message={error ?? 'Problem not found'} onRetry={reload} />

  return (
    <div className="space-y-4">
      <Link to="/coding" className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ChevronLeft className="size-4" /> All problems</Link>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Problem */}
        <Card className="space-y-4 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2"><Badge tone={levelTone[p.difficulty]}>{p.difficulty}</Badge>{p.tags.map((t) => <span key={t} className="text-xs text-muted">#{t}</span>)}</div>
            <h1 className="mt-2 text-2xl font-bold">{p.title}</h1>
          </div>
          <p className="whitespace-pre-line leading-relaxed">{p.description}</p>
          {p.samples.map((s, i) => (
            <div key={i}>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Example {i + 1}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <pre className="overflow-x-auto rounded-xl bg-surface-2 p-3 font-mono text-sm"><span className="text-xs text-muted">Input{'\n'}</span>{s.input}</pre>
                <pre className="overflow-x-auto rounded-xl bg-surface-2 p-3 font-mono text-sm"><span className="text-xs text-muted">Output{'\n'}</span>{s.output}</pre>
              </div>
              {s.explanation && <p className="mt-1 text-sm text-muted">{s.explanation}</p>}
            </div>
          ))}
          <div className="space-y-2 border-t border-border pt-4">
            {p.hints.slice(0, hintsShown).map((h, i) => <p key={i} className="flex gap-2 rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning"><Lightbulb className="mt-0.5 size-4 shrink-0" />Hint {i + 1}: {h}</p>)}
            <div className="flex flex-wrap gap-2">
              {hintsShown < p.hints.length && <Button variant="secondary" onClick={() => setHintsShown(hintsShown + 1)}><Lightbulb className="size-4" />Show hint {hintsShown + 1} of {p.hints.length}</Button>}
              {!solution && <Button variant="ghost" onClick={async () => setSolution((await api<{ solution: string }>(`/coding/problems/${p.slug}/solution`)).solution)}>Show solution approach</Button>}
            </div>
            {solution && <div className="rounded-xl bg-success-soft p-3 text-sm"><b>Solution approach: </b>{solution}</div>}
          </div>
        </Card>

        {/* Editor */}
        <div className="space-y-3">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
              <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="h-9 rounded-lg border border-border bg-surface px-2 text-sm" aria-label="Language">
                {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
              <span className="text-xs text-muted">{lang === 'python' ? 'Runs in your browser' : config.data?.serverExecution ? 'Runs in an isolated sandbox' : 'Not executed here: self-review'}</span>
              <button onClick={() => { const t = p.starter?.[lang] ?? TEMPLATE[lang]; setCode(t); writeDraft(draftKey(p.slug, lang), t) }} className="ml-auto text-xs text-muted hover:text-text">Reset code</button>
            </div>
            <div className="h-[380px]">
              <Editor language={LANGS.find((l) => l.id === lang)!.monaco} value={code} theme={theme === 'dark' ? 'vs-dark' : 'light'}
                onChange={(v) => { setCode(v ?? ''); writeDraft(draftKey(p.slug, lang), v ?? '') }}
                loading={<Spinner label="Loading editor…" />}
                options={{ fontSize: 14, minimap: { enabled: false }, scrollBeyondLastLine: false, tabSize: 4, automaticLayout: true, padding: { top: 10 } }} />
            </div>
          </Card>

          <Card className="space-y-3 p-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} className="accent-[var(--primary)]" />Run with custom input</label>
            {useCustom && <textarea value={custom} onChange={(e) => setCustom(e.target.value)} rows={3} aria-label="Custom input" className="w-full rounded-xl border border-border bg-surface p-2 font-mono text-sm" />}
            <div className="flex flex-wrap gap-2">
              {canRun ? (
                <>
                  <Button variant="secondary" loading={busy === 'run' || busy === 'loading'} disabled={!!busy} onClick={() => runTests('run')}><Play className="size-4" />Run</Button>
                  <Button loading={busy === 'submit'} disabled={!!busy} onClick={() => runTests('submit')}><Send className="size-4" />Submit</Button>
                </>
              ) : (
                <Button onClick={selfReview}><Send className="size-4" />Submit for self-review</Button>
              )}
              {busy === 'loading' && <span className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" />Loading Python (first run only)…</span>}
            </div>
          </Card>

          {runError && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{runError}</p>}
          {verdict && (
            <div className={`flex items-center gap-2 rounded-xl p-3 font-semibold ${!verdict.executed ? 'bg-surface-2' : verdict.passed ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}>
              {!verdict.executed ? 'Saved for self-review. Compare your code with the solution approach on the left.'
                : verdict.passed ? <><CheckCircle2 className="size-5" />All sample tests passed!</> : <><XCircle className="size-5" />Some tests failed. Check the details below.</>}
            </div>
          )}
          {runs && runs.map((r, i) => (
            <Card key={i} className="space-y-2 p-3 text-sm">
              <div className="flex items-center gap-2 font-semibold">
                {r.pass === undefined ? 'Custom run' : r.pass ? <><CheckCircle2 className="size-4 text-success" />Test {i + 1} passed</> : <><XCircle className="size-4 text-danger" />Test {i + 1} failed</>}
                {r.out.ms !== undefined && <span className="ml-auto text-xs font-normal text-muted">{r.out.ms} ms</span>}
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <pre className="overflow-x-auto rounded-lg bg-surface-2 p-2 font-mono text-xs"><span className="text-muted">Input{'\n'}</span>{r.input}</pre>
                <pre className="overflow-x-auto rounded-lg bg-surface-2 p-2 font-mono text-xs"><span className="text-muted">Your output{'\n'}</span>{r.out.stdout || ' '}</pre>
                {r.expected !== undefined && <pre className="overflow-x-auto rounded-lg bg-surface-2 p-2 font-mono text-xs"><span className="text-muted">Expected{'\n'}</span>{r.expected}</pre>}
              </div>
              {r.out.stderr && <pre className="overflow-x-auto rounded-lg bg-danger-soft p-2 font-mono text-xs text-danger">{r.out.stderr}</pre>}
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
