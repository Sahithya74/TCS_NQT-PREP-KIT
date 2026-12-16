import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MODULES, toneBg } from '../lib/modules'
import type { Subject } from '../lib/types'
import { ProgressBar } from './ui/Progress'

export function ModuleGrid({ subjects }: { subjects?: Subject[] }) {
  const bySlug = new Map(subjects?.map((s) => [s.slug, s]))
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {MODULES.map((m, i) => {
        const s = m.subjectSlug ? bySlug.get(m.subjectSlug) : undefined
        const I = m.icon
        return (
          <motion.div key={m.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            <Link to={m.to} className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card">
              <div className="flex items-start gap-3">
                <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${toneBg[m.tone]}`}><I className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug">{m.title}</h3>
                  <p className="text-sm text-muted">{m.blurb}</p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>
              {s && (
                <div className="mt-4 flex items-center gap-3 text-xs text-muted">
                  <ProgressBar value={s.topicCount ? (100 * s.completedCount) / s.topicCount : 0} className="flex-1" />
                  <span>{s.completedCount}/{s.topicCount} topics</span>
                </div>
              )}
            </Link>
          </motion.div>
        )
      })}
    </div>
  )
}
