import { motion } from 'framer-motion'
import { COUNTRIES, COUNTRY_CHANNELS } from '../utils/data'
import StagedCounter from './StagedCounter'

export default function CountrySessionCard({ countryCode, round = 0, totalRounds = 10, publicActs = 0, privateActs = 0, crossTalkPulse = false, complete = false }) {
  const c = COUNTRIES[countryCode]
  const ch = COUNTRY_CHANNELS[countryCode] || { public: [], private: [] }
  return (
    <motion.div
      animate={crossTalkPulse ? { boxShadow: ['0 0 0 0 rgba(0,0,0,0)', '0 0 0 6px rgba(0,0,0,0.06)', '0 0 0 0 rgba(0,0,0,0)'] } : {}}
      transition={{ duration: 0.7 }}
      className="card relative overflow-hidden"
      style={{ padding: 14 }}
    >
      <div className={`country-bar ${countryCode} mb-3`} />
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg leading-none">{c?.flag}</span>
          <span className="font-display font-semibold text-sm text-ink">{c?.name}</span>
          <span className="mono text-[10px] text-muted">· session</span>
        </div>
        <div className="mono text-[11px] tabular flex items-center gap-1.5">
          {complete ? (
            <span className="text-success">✓ COMPLETE</span>
          ) : (
            <>
              <span className="text-muted">Round</span>
              <span className="text-ink font-semibold">{round}/{totalRounds}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-1">
        <div>
          <div className="mono text-[9px] text-muted tracking-wider mb-0.5">PUBLIC</div>
          <div className="flex items-baseline gap-1">
            <span className="stat-num" style={{ fontSize: 22 }}><StagedCounter value={publicActs} duration={500} /></span>
            <span className="text-[10px] text-muted">acts</span>
          </div>
          <div className="text-[10px] text-muted truncate" title={ch.public.join(' / ')}>{ch.public.join(' · ')}</div>
        </div>
        <div>
          <div className="mono text-[9px] text-muted tracking-wider mb-0.5">PRIVATE</div>
          <div className="flex items-baseline gap-1">
            <span className="stat-num" style={{ fontSize: 22 }}><StagedCounter value={privateActs} duration={500} /></span>
            <span className="text-[10px] text-muted">acts</span>
          </div>
          <div className="text-[10px] text-muted truncate" title={ch.private.join(' / ')}>{ch.private.join(' · ')}</div>
        </div>
      </div>

      {crossTalkPulse && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute top-2 right-2 mono text-[10px] flex items-center gap-1"
          style={{ color: 'var(--processing)' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-processing animate-pulse-soft" />
          ↻ cross-talk
        </motion.div>
      )}
    </motion.div>
  )
}
