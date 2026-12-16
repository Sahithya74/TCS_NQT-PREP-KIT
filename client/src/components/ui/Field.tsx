import type { InputHTMLAttributes } from 'react'

export function Field({ label, error, id, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const fid = id ?? p.name
  return (
    <label htmlFor={fid} className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <input id={fid} className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-text placeholder:text-muted/70 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" {...p} />
      {error && <span className="text-xs text-danger">{error}</span>}
    </label>
  )
}
