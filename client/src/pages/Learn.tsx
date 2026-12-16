import { ModuleGrid } from '../components/ModuleGrid'
import { ErrorState } from '../components/ui/States'
import type { Subject } from '../lib/types'
import { useFetch } from '../lib/useFetch'

export default function Learn() {
  const { data, error, reload } = useFetch<{ subjects: Subject[] }>('/subjects')
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Learn</h1>
        <p className="mt-1 text-muted">Pick a subject. Every topic has short notes, and key topics have a 2–3 minute animated lesson.</p>
      </header>
      {error ? <ErrorState message={error} onRetry={reload} /> : <ModuleGrid subjects={data?.subjects} />}
      <p className="text-xs text-muted">
        This syllabus is recommended preparation coverage. It does not claim that every topic appears in every TCS NQT version. Check the latest official TCS notification for the current pattern.
      </p>
    </div>
  )
}
