export default function BigStat({ value, label }) {
  return (
    <div className="text-center">
      <div className="stat-num">{value}</div>
      <div className="mt-2 mono text-xs text-muted tracking-wider">{label}</div>
    </div>
  )
}
