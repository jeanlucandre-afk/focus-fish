// Small priority pill (HIGH / MEDIUM / LOW) with semantic colors.

const STYLES = {
  HIGH: { bg: 'var(--success-bg)', color: 'var(--success)', label: 'HIGH' },
  MEDIUM: { bg: 'var(--warn-bg)', color: 'var(--warn-text)', label: 'MEDIUM' },
  LOW: { bg: '#f3f4f6', color: 'var(--muted)', label: 'LOW' },
}

export default function PriorityBadge({ priority = 'MEDIUM' }) {
  const s = STYLES[priority] || STYLES.MEDIUM
  return (
    <span
      className="pill mono"
      style={{ background: s.bg, color: s.color, fontSize: 10, padding: '2px 8px', letterSpacing: '0.06em' }}
    >
      {s.label}
    </span>
  )
}
