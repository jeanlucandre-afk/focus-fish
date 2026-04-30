import { motion } from 'framer-motion'

export default function SentimentMeter({ sentiment, country = 'china', animated = true, animateDelay = 0 }) {
  const { positive = 0, neutral = 0, negative = 0 } = sentiment
  const total = positive + neutral + negative
  const pPct = total ? (positive / total) * 100 : 0
  const nPct = total ? (neutral / total) * 100 : 0
  const negPct = total ? (negative / total) * 100 : 0

  const colorMap = { china: 'var(--china)', usa: 'var(--usa)', india: 'var(--india)' }
  const positiveColor = colorMap[country] || '#16a34a'

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="mono text-[11px] text-muted tracking-wider uppercase">Sentiment</span>
        <div className="flex items-center gap-3 mono text-[11px] tabular">
          <span style={{ color: positiveColor }}>+{positive}</span>
          <span className="text-muted">±{neutral}</span>
          <span className="text-danger">-{negative}</span>
        </div>
      </div>
      <div className="flex h-2 w-full overflow-hidden rounded-sm bg-border">
        <motion.div
          className="h-full"
          style={{ background: positiveColor }}
          initial={animated ? { width: 0 } : { width: `${pPct}%` }}
          animate={{ width: `${pPct}%` }}
          transition={{ duration: 1.4, delay: animateDelay, ease: 'easeOut' }}
        />
        <motion.div
          className="h-full"
          style={{ background: 'var(--subtle)' }}
          initial={animated ? { width: 0 } : { width: `${nPct}%` }}
          animate={{ width: `${nPct}%` }}
          transition={{ duration: 1.4, delay: animateDelay + 0.2, ease: 'easeOut' }}
        />
        <motion.div
          className="h-full"
          style={{ background: 'var(--danger)' }}
          initial={animated ? { width: 0 } : { width: `${negPct}%` }}
          animate={{ width: `${negPct}%` }}
          transition={{ duration: 1.4, delay: animateDelay + 0.4, ease: 'easeOut' }}
        />
      </div>
    </div>
  )
}
