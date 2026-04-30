import { useEffect, useRef } from 'react'

export default function TerminalLog({ projectId = 'proj_f95898d38529', lines = [], title = 'SYSTEM DASHBOARD' }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [lines.length])
  return (
    <div className="terminal w-full">
      <div className="flex items-center justify-between mb-3 mono text-xs text-term-dim">
        <span style={{ color: 'var(--term-dim)' }}>{title}</span>
        <span style={{ color: 'var(--term-dim)' }}>{projectId}</span>
      </div>
      <div ref={ref} className="space-y-1 max-h-44 overflow-y-auto scrollbar-thin">
        {lines.length === 0 && (
          <div className="terminal-line">
            <span className="terminal-time">--:--:--.---</span>
            <span style={{ color: 'var(--term-dim)' }}>Awaiting input...</span>
          </div>
        )}
        {lines.map((l, i) => (
          <div key={i} className="terminal-line">
            <span className="terminal-time">{l.time}</span>
            <span style={l.kind === 'success' ? { color: 'var(--term-accent)' } : undefined}>
              {l.kind === 'success' ? '✓ ' : ''}
              {l.text}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
