import { useEffect, useRef, useState } from 'react'

// Counts up to `value` over `duration` ms using easeOutCubic. Re-runs whenever
// `value` changes. Used in CompareInsights stats so percentages and sentiment
// scores roll in instead of just appearing.
export default function AnimatedNumber({ value = 0, duration = 900, prefix = '', suffix = '', signed = false, className = '' }) {
  const [n, setN] = useState(0)
  const rafRef = useRef(null)

  useEffect(() => {
    const target = Number(value) || 0
    const start = n
    const diff = target - start
    if (diff === 0) return
    const t0 = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = start + diff * eased
      setN(target >= 0 && start >= 0 ? Math.round(current) : Math.round(current))
      if (t < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [value, duration]) // eslint-disable-line react-hooks/exhaustive-deps

  const sign = signed && n > 0 ? '+' : ''
  return <span className={`tabular ${className}`}>{prefix}{sign}{n}{suffix}</span>
}
