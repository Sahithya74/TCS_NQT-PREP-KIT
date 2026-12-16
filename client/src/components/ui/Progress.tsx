export function ProgressBar({ value, className = '', tone = 'primary' }: { value: number; className?: string; tone?: 'primary' | 'success' }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={`h-2 rounded-full bg-surface-2 overflow-hidden ${className}`} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${tone === 'success' ? 'bg-success' : 'bg-primary'}`} style={{ width: `${v}%` }} />
    </div>
  )
}

export function ProgressRing({ value, size = 96, stroke = 9, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute text-center leading-tight">
        <div className="text-xl font-bold">{Math.round(v)}%</div>
        {label && <div className="text-[11px] text-muted">{label}</div>}
      </div>
    </div>
  )
}
