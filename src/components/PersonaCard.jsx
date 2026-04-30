import { avatarUrl } from '../utils/data'

export default function PersonaCard({ persona, country = 'china', compact = false }) {
  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <img src={avatarUrl(persona.id, country)} alt="" className="w-7 h-7 rounded-full bg-bg border border-border" />
        <div className="leading-tight">
          <div className="text-xs font-medium text-ink truncate">{persona.nameRoman}</div>
          <div className="text-[10px] text-muted truncate">{persona.role}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="card hover:border-ink transition-colors group">
      <div className="flex items-start gap-3">
        <img src={avatarUrl(persona.id, country)} alt="" className="w-12 h-12 rounded-full bg-bg border border-border flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className={`font-medium text-ink ${country === 'china' ? 'cn' : ''}`}>{persona.name}</div>
          {persona.name !== persona.nameRoman && (
            <div className="text-sm text-muted">{persona.nameRoman}</div>
          )}
          <div className="text-xs text-muted mt-0.5">
            {persona.age} · {persona.role} · {persona.city}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {persona.platforms.slice(0, 3).map((p) => (
          <span key={p} className="tag text-[10px]" style={{ padding: '2px 8px' }}>{p}</span>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {persona.values.map((v) => (
          <span key={v} className="text-[10px] text-muted px-1.5 py-0.5 rounded bg-bg border border-border">
            {v}
          </span>
        ))}
      </div>

      <div className="mt-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button className="text-[11px] mono text-muted hover:text-ink">Edit</button>
        <button className="text-[11px] mono text-muted hover:text-ink">↻ Regenerate</button>
      </div>
    </div>
  )
}
