import { useEffect, useState } from 'react'

// Reveals text character-by-character for an agent-thinking feel.
export default function AgentTypewriter({ text = '', speedMs = 18, start = true, onDone, className = '' }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!start) return
    setN(0)
    let i = 0
    const id = setInterval(() => {
      i++
      setN(i)
      if (i >= text.length) {
        clearInterval(id)
        onDone?.()
      }
    }, speedMs)
    return () => clearInterval(id)
  }, [start, text]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className={className}>
      {text.slice(0, n)}
      {n < text.length && <span className="caret" style={{ background: 'currentColor' }} />}
    </span>
  )
}
