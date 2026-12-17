import { LinkButton } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <EmptyState title="Page not found">That page doesn't exist. <LinkButton to="/dashboard" variant="ghost">Go to dashboard</LinkButton></EmptyState>
    </div>
  )
}
