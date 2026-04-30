import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import Header from '../components/Header'
import StatusPill from '../components/StatusPill'
import ChatMessage from '../components/ChatMessage'
import { COUNTRIES, STAKEHOLDER_ROLES, getCellInsights, getMessages, getScenario, aggregateRegionSummary } from '../utils/data'
import { useRun } from '../context/RunContext'

function sentimentColor(score) {
  if (score >= 20) return { bg: '#dcfce7', text: '#15803d', label: 'positive' }
  if (score >= 5) return { bg: '#ecfdf5', text: '#047857', label: 'mild positive' }
  if (score > -10) return { bg: '#fef3c7', text: '#92400e', label: 'neutral' }
  if (score > -20) return { bg: '#fef2f2', text: '#b91c1c', label: 'mild negative' }
  return { bg: '#fee2e2', text: '#991b1b', label: 'negative' }
}

function AudienceFullCard({ regionCode, audience, scenarioId }) {
  const cell = getCellInsights(regionCode, audience, scenarioId)
  const meta = STAKEHOLDER_ROLES.find((r) => r.id === audience)
  const messages = useMemo(
    () => getMessages(regionCode, scenarioId).filter((m) => m.stakeholderRole === audience),
    [regionCode, scenarioId, audience]
  )
  if (!cell) return null
  const colors = sentimentColor(cell.sentiment)
  const dShift = cell.decisionImpact?.delta
  const isPos = typeof dShift === 'number' ? dShift > 0 : String(dShift).startsWith('+')

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-strong"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{meta?.icon}</span>
          <div>
            <div className="font-display font-semibold text-xl">{meta?.label}</div>
            <div className="text-xs text-muted">{meta?.desc}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="stat-num" style={{ fontSize: 36, color: colors.text }}>
            {cell.sentiment > 0 ? '+' : ''}{cell.sentiment}
          </div>
          <div className="mono text-[10px] text-muted">{colors.label.toUpperCase()}</div>
        </div>
      </div>

      {cell.decisionImpact && (
        <div className="card mb-4" style={{ background: colors.bg, padding: 14 }}>
          <div className="flex items-center justify-between">
            <div>
              <div className="mono text-[10px] text-muted tracking-wider">DECISION IMPACT</div>
              <div className="font-display font-semibold text-base mt-0.5">{cell.decisionImpact.label}</div>
            </div>
            <div className="stat-num" style={{ fontSize: 28, color: isPos ? 'var(--success)' : 'var(--danger)' }}>
              {typeof dShift === 'number' && dShift > 0 ? '+' : ''}{dShift}{cell.decisionImpact.unit}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-5 space-y-4">
          <div>
            <div className="mono text-[10px] text-muted mb-2 tracking-wider">TOP THEMES</div>
            <ul className="space-y-1.5">
              {cell.themes.map((t, i) => (
                <li key={i} className="text-sm text-ink leading-snug flex gap-2">
                  <span className="text-muted flex-shrink-0">→</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          {cell.risks && (
            <div>
              <div className="mono text-[10px] mb-2 tracking-wider" style={{ color: 'var(--danger)' }}>⚠ RISK FLAGS</div>
              <ul className="space-y-1.5">
                {cell.risks.map((r, i) => (
                  <li key={i} className="text-sm text-ink leading-snug flex gap-2">
                    <span className="flex-shrink-0" style={{ color: 'var(--danger)' }}>×</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {cell.opportunities && (
            <div>
              <div className="mono text-[10px] mb-2 tracking-wider" style={{ color: 'var(--success)' }}>✓ OPPORTUNITY ANGLE</div>
              <ul className="space-y-1.5">
                {cell.opportunities.map((o, i) => (
                  <li key={i} className="text-sm text-ink leading-snug flex gap-2">
                    <span className="flex-shrink-0" style={{ color: 'var(--success)' }}>+</span>
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="col-span-7 space-y-3">
          <div className="mono text-[10px] text-muted tracking-wider">CONVERSATION SAMPLE</div>
          {messages.length === 0 && (
            <div className="text-xs text-muted italic">No conversation captured for this audience in this scenario.</div>
          )}
          <div className="space-y-2 max-h-[420px] overflow-y-auto scrollbar-thin pr-1">
            {messages.map((m, i) => (
              <ChatMessage key={i} message={m} country={regionCode} />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function RegionDetail() {
  const navigate = useNavigate()
  const { regionCode } = useParams()
  const { scenario, selectedCells } = useRun()
  const region = COUNTRIES[regionCode]
  const scenarioObj = getScenario(scenario)

  if (!region) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header status="Region not found" />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="font-display text-xl mb-2">Region not found</div>
            <button onClick={() => navigate('/insights')} className="btn">← Back to Insights</button>
          </div>
        </main>
      </div>
    )
  }

  const audiences = selectedCells?.[regionCode] || []
  const summary = aggregateRegionSummary(regionCode, scenario, selectedCells)
  const colors = sentimentColor(summary.avg)
  const bestMeta = STAKEHOLDER_ROLES.find((r) => r.id === summary.bestAudience)
  const worstMeta = STAKEHOLDER_ROLES.find((r) => r.id === summary.worstAudience)

  return (
    <div className="min-h-screen flex flex-col">
      <Header status={`${region.name} Detail`} statusKind="success" />

      <main className="flex-1 px-6 py-6">
        <div className="max-w-7xl mx-auto">
          {/* Top bar */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <button onClick={() => navigate('/insights')} className="mono text-xs text-muted hover:text-ink mb-2">← All regions</button>
              <div className="flex items-center gap-3">
                <span className={`country-bar ${regionCode}`} style={{ width: 48, height: 4 }} />
                <span className="text-3xl">{region.flag}</span>
                <h1 className="font-display text-3xl font-semibold text-ink">{region.name}</h1>
                <StatusPill status="success" label={`${audiences.length} AUDIENCES`} />
              </div>
              <div className="mt-1 text-sm text-muted">
                {region.language} · {region.platforms.join(' · ')}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => navigate('/interact')} className="btn">Deep Interaction</button>
              <button onClick={() => navigate('/report')} className="btn btn-primary">View Full Report →</button>
            </div>
          </div>

          {/* Aggregate region card */}
          <div className="card-strong mb-6">
            <div className="grid grid-cols-4 gap-6">
              <div>
                <div className="mono text-[10px] text-muted tracking-wider">REGION AVG SENTIMENT</div>
                <div className="stat-num mt-1" style={{ color: colors.text }}>
                  {summary.avg > 0 ? '+' : ''}{summary.avg}
                </div>
                <div className="text-xs text-muted">{colors.label}</div>
              </div>
              <div>
                <div className="mono text-[10px] text-muted tracking-wider">DOMINANT POSITIVE</div>
                <div className="font-display font-semibold mt-1">{bestMeta?.icon} {bestMeta?.label}</div>
                <div className="text-xs" style={{ color: 'var(--success)' }}>+{summary.bestSentiment}</div>
              </div>
              <div>
                <div className="mono text-[10px] text-muted tracking-wider">BIGGEST RISK</div>
                <div className="font-display font-semibold mt-1">{worstMeta?.icon} {worstMeta?.label}</div>
                <div className="text-xs" style={{ color: 'var(--danger)' }}>{summary.worstSentiment}</div>
              </div>
              <div>
                <div className="mono text-[10px] text-muted tracking-wider">AUDIENCES ANALYZED</div>
                <div className="stat-num mt-1">{summary.count}</div>
                <div className="text-xs text-muted">in this region</div>
              </div>
            </div>
          </div>

          {/* Per-audience full cards */}
          <div className="space-y-4">
            {audiences.map((a) => (
              <AudienceFullCard key={a} regionCode={regionCode} audience={a} scenarioId={scenario} />
            ))}
          </div>

          {/* Bottom action bar */}
          <div className="mt-8 flex items-center justify-between">
            <button onClick={() => navigate('/insights')} className="btn">← Back to all regions</button>
            <div className="flex gap-2">
              <button onClick={() => navigate('/interact')} className="btn">Deep Interaction →</button>
              <button onClick={() => navigate('/report')} className="btn btn-primary">View Full Report →</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
