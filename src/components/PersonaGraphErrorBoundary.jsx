import { Component } from 'react'

// Catches render/effect errors thrown inside PersonaGraph so a graph bug
// doesn't black-hole the whole /run page. The fallback shows the message
// and a Retry button that resets the boundary by remounting children.
export default class PersonaGraphErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null, key: 0 }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // Surface in dev console so we can read it from devtools.
    // eslint-disable-next-line no-console
    console.error('[PersonaGraph crashed]', error, info?.componentStack)
  }

  retry = () => {
    this.setState((s) => ({ error: null, key: s.key + 1 }))
  }

  render() {
    if (this.state.error) {
      const msg = String(this.state.error?.message || this.state.error)
      return (
        <div className="w-full h-full flex items-center justify-center" style={{ padding: 16 }}>
          <div style={{ maxWidth: 480 }}>
            <div className="mono text-[11px] tracking-wider text-muted mb-2">PERSONA_GRAPH · RUNTIME_ERROR</div>
            <div className="font-display text-base font-semibold text-ink mb-1">Graph render failed</div>
            <div className="mono text-[11px] text-muted mb-3" style={{ wordBreak: 'break-word' }}>
              {msg.slice(0, 240)}
            </div>
            <button onClick={this.retry} className="btn btn-secondary">Retry render →</button>
          </div>
        </div>
      )
    }
    // Keying the children forces a fresh mount on retry.
    return <div key={this.state.key} className="w-full h-full">{this.props.children}</div>
  }
}
