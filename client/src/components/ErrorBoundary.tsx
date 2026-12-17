import { Component, type ReactNode } from 'react'
import { ErrorState } from './ui/States'

/** Catches render errors (and failed lazy chunk loads) so one broken page never blanks the app. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }
  componentDidCatch(error: Error) { console.error(error) }
  render() {
    if (!this.state.error) return this.props.children
    const chunk = /dynamically imported module|Loading chunk/i.test(this.state.error.message)
    return (
      <ErrorState
        message={chunk ? 'This page could not be loaded. Check your connection and try again.' : 'Something went wrong on this page.'}
        onRetry={() => (chunk ? window.location.reload() : this.setState({ error: null }))}
      />
    )
  }
}
