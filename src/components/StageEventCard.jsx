import { motion } from 'framer-motion'

// MiroFish-style timestamped event card. Renders a header pill with a status dot,
// a right-aligned timestamp, and a list of key/value rows.
//
// Props:
//   title:     string — e.g. "ONTOLOGY PRIMED"
//   timestamp: string — e.g. "11:25:50"
//   status:    'pending' | 'active' | 'done'
//   rows:      Array<{ label: string, value: string | ReactNode }>
//   children:  optional extra body content rendered below the rows
export default function StageEventCard({ title, timestamp, status = 'pending', rows = [], children }) {
  const dotClass =
    status === 'done' ? 'bg-success' :
    status === 'active' ? 'bg-processing animate-pulse-soft' :
    'bg-subtle'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="card"
      style={{ padding: '14px 16px' }}
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${dotClass}`} />
          <span className="mono text-[11px] tracking-wider font-semibold text-ink">{title}</span>
        </div>
        <span className="mono text-[11px] text-muted tabular">{timestamp}</span>
      </div>
      {rows.length > 0 && (
        <dl className="space-y-1">
          {rows.map((r, i) => (
            <div key={i} className="flex items-baseline gap-3 text-[12px]">
              <dt className="mono text-[10px] text-muted tracking-wider flex-shrink-0" style={{ minWidth: 110 }}>
                {r.label}
              </dt>
              <dd className="text-ink">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children && <div className="mt-3">{children}</div>}
    </motion.div>
  )
}
