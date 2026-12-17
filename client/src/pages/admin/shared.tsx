import { AlertCircle, CheckCircle2 } from 'lucide-react'
import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import type { Issue } from '../../lib/api'

export const inputCls = 'w-full rounded-xl border border-border bg-surface px-3 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

export function Label({ text, children, hint }: { text: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{text}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Select({ className = '', ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${inputCls} h-10 ${className}`} {...p} />
}

export function TextArea({ className = '', mono, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean }) {
  return <textarea className={`${inputCls} py-2 ${mono ? 'font-mono text-[13px] leading-5' : ''} ${className}`} spellCheck={!mono} {...p} />
}

/** Result banner for save/validate actions, listing every validation issue. */
export function Notice({ ok, text, issues = [] }: { ok: boolean; text: string; issues?: Issue[] }) {
  return (
    <div role="status" className={`rounded-xl p-3 text-sm ${ok ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`}>
      <div className="flex items-center gap-2 font-medium">{ok ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />}{text}</div>
      {issues.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-6 text-xs">
          {issues.slice(0, 12).map((i, n) => <li key={n}><code className="font-mono">{i.path || '(root)'}</code>: {i.message}</li>)}
          {issues.length > 12 && <li>…and {issues.length - 12} more</li>}
        </ul>
      )}
    </div>
  )
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages === 1) return null
  return (
    <div className="flex items-center justify-between gap-3 pt-3 text-sm text-muted">
      <span>Page {page} of {pages} · {total} items</span>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-40">Previous</button>
        <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-lg border border-border px-3 py-1 disabled:opacity-40">Next</button>
      </div>
    </div>
  )
}

export const SourceBadge = ({ source }: { source: 'seed' | 'admin' }) => (
  <span title={source === 'admin' ? 'Edited in admin; the seed script will not overwrite it' : 'From the content files; editing it here makes it admin-owned'}
    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${source === 'admin' ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted'}`}>
    {source === 'admin' ? 'admin' : 'seed'}
  </span>
)
