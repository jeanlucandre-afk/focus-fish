export default function StatusPill({ status = 'ready', label }) {
  const map = {
    success: { cls: 'pill-success', text: label || 'BUILD COMPLETE' },
    processing: { cls: 'pill-processing', text: label || 'PROCESSING' },
    ready: { cls: 'pill-ready', text: label || 'READY' },
    running: { cls: 'pill-processing', text: label || 'RUNNING...' },
  }
  const { cls, text } = map[status] || map.ready
  return (
    <span className={`pill ${cls}`}>
      {status === 'processing' || status === 'running' ? (
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse-soft" />
      ) : null}
      {text}
    </span>
  )
}
