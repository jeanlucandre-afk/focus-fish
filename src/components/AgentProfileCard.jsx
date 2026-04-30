import { motion } from 'framer-motion'
import { avatarUrl, COUNTRIES } from '../utils/data'

const DESCRIPTOR_BY_VALUE = {
  'Trend-forward': 'Early adopter, follows what creators on visual platforms are sharing.',
  'Brand-conscious': 'Decision driven by brand prestige and peer-group signaling.',
  'Frugal': 'Value-first; cross-references prices and waits for discounts.',
  'Family-first': 'Decisions are filtered through how they affect the household.',
  'Career-driven': 'Time-poor; prefers efficient choices that signal status.',
  'Eco-aware': 'Sustainability and corporate-ethics framing matter.',
  'Tech-savvy': 'Reads ingredient lists, datasheets, and reviews before buying.',
  'National-pride': 'Domestic-brand preference and patriotic framing land hardest.',
  'Skeptical': 'Defaults to dismissal; needs evidence to flip.',
}

function descriptorFor(persona) {
  for (const v of persona.values) {
    if (DESCRIPTOR_BY_VALUE[v]) return DESCRIPTOR_BY_VALUE[v]
  }
  return 'Mainstream consumer with mixed preferences.'
}

export default function AgentProfileCard({ persona, country, topicAffinities = [] }) {
  const c = COUNTRIES[country]
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="card-strong"
    >
      <div className="flex items-start gap-4">
        <img src={avatarUrl(persona.id, country)} alt="" className="w-14 h-14 rounded-full bg-bg border border-border flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`font-display font-semibold text-lg text-ink ${country === 'china' ? 'cn' : ''}`}>{persona.name}</span>
            {persona.name !== persona.nameRoman && (
              <span className="text-sm text-muted">· {persona.nameRoman}</span>
            )}
            <span className="ml-auto text-xs text-muted">{c?.flag} {c?.name}</span>
          </div>
          <div className="text-xs text-muted mt-0.5">
            {persona.age} · {persona.role} · {persona.city}
          </div>
          <div className="text-sm text-ink mt-2 leading-snug">{descriptorFor(persona)}</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">VALUE TAGS</div>
          <div className="flex flex-wrap gap-1.5">
            {persona.values.map((v) => (
              <span key={v} className="tag" style={{ padding: '2px 8px' }}>{v}</span>
            ))}
          </div>
        </div>
        <div>
          <div className="mono text-[10px] text-muted mb-1.5 tracking-wider">TOPIC AFFINITIES</div>
          <div className="flex flex-wrap gap-1.5">
            {topicAffinities.slice(0, 3).map((t) => (
              <span key={t} className="pill pill-success" style={{ padding: '2px 8px' }}>{t}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {persona.platforms.map((p) => (
          <span key={p} className="text-[10px] text-muted px-1.5 py-0.5 rounded bg-bg border border-border">
            {p}
          </span>
        ))}
      </div>
    </motion.div>
  )
}
