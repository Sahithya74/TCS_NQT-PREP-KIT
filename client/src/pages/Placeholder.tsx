import { Construction } from 'lucide-react'
import { LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/States'

/** Shown for modules that are still being built, so navigation never dead-ends. */
export default function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <Card className="p-6">
        <EmptyState title="This module is being built" icon={<Construction className="size-6" />}>{text}</EmptyState>
        <div className="mt-2 flex justify-center"><LinkButton to="/learn" variant="secondary">Explore lessons meanwhile</LinkButton></div>
      </Card>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <EmptyState title="Page not found">That page doesn't exist. <LinkButton to="/dashboard" variant="ghost">Go to dashboard</LinkButton></EmptyState>
    </div>
  )
}
