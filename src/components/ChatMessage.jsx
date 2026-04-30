import { motion } from 'framer-motion'
import { avatarUrl } from '../utils/data'

const SENTIMENT_DOT = {
  positive: 'var(--success)',
  neutral: 'var(--subtle)',
  negative: 'var(--danger)',
}

export default function ChatMessage({ message, country = 'china' }) {
  const { persona, platform, time, text, translation, sentiment } = message
  const isCJK = country === 'china'

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="chat-bubble"
    >
      <div className="flex items-start gap-2.5">
        <img
          src={avatarUrl(persona.id, country)}
          alt=""
          className="w-7 h-7 rounded-full bg-bg border border-border flex-shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 mb-1">
            <span className={`text-xs font-semibold text-ink ${isCJK ? 'cn' : ''}`}>{persona.name}</span>
            <span className="text-[10px] mono text-muted">{platform}</span>
            <span className="text-[10px] mono text-muted ml-auto">{time}</span>
            <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ background: SENTIMENT_DOT[sentiment] || SENTIMENT_DOT.neutral }}
              title={sentiment}
            />
          </div>
          <div className={`text-sm text-ink leading-snug ${isCJK ? 'cn' : ''}`}>{text}</div>
          {translation && (
            <div className="text-[11px] text-muted leading-snug mt-1">[EN: {translation}]</div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
