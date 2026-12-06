import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: undefined })
  }
  componentDidCatch(error: Error) {
    console.error('[6AMBOX]', error)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="card mx-auto mt-16 max-w-lg p-8 text-center">
        <p className="eyebrow mb-2">Something burnt</p>
        <h2 className="mb-2 text-3xl font-semibold">This page hit an error</h2>
        <p className="mb-5 text-sm text-muted">{this.state.error.message}</p>
        <div className="flex justify-center gap-2">
          <button className="h-10 rounded-full bg-tomato px-5 text-sm text-paper" onClick={() => this.setState({ error: undefined })}>Try again</button>
          <a className="flex h-10 items-center rounded-full border border-beige px-5 text-sm" href="#/">Back to Home</a>
        </div>
      </div>
    )
  }
}
