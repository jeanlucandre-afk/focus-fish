import { Link, useLocation } from 'react-router-dom'

const STEP_NAMES = {
  '/': '01 Define Scenario',
  '/markets': '02 Select Markets',
  '/groups': '03 Build Focus Groups',
  '/run': '04 Run Simulation',
  '/insights': '05 Compare Insights',
  '/interact': '06 Deep Interaction',
}

const STEP_NUM = {
  '/': 1,
  '/markets': 2,
  '/groups': 3,
  '/run': 4,
  '/insights': 5,
  '/interact': 6,
}

const TOTAL_STEPS = 6

export default function Header({ status = 'Ready', statusKind = 'ready' }) {
  const loc = useLocation()
  const stepName = STEP_NAMES[loc.pathname] ?? ''
  const stepNum = STEP_NUM[loc.pathname] ?? 1

  return (
    <header className="border-b border-border bg-surface">
      <div className="px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-4">
          {loc.pathname !== '/' && (
            <Link to="/" className="text-muted hover:text-ink text-lg" aria-label="Back">
              ←
            </Link>
          )}
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-ink flex items-center justify-center text-white font-mono text-xs font-bold">
              FF
            </div>
            <span className="font-semibold text-ink tracking-tight">FocusFish</span>
          </Link>
        </div>

        <div className="flex items-center gap-6">
          {stepName && (
            <div className="mono text-sm text-muted tabular">
              <span className="mr-2">Step</span>
              <span className="text-ink">{stepNum}/{TOTAL_STEPS}</span>
              <span className="ml-3 text-ink">{stepName.replace(/^\d+\s/, '')}</span>
            </div>
          )}
          <div className="flex items-center gap-2 mono text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                statusKind === 'processing'
                  ? 'bg-processing animate-pulse-soft'
                  : statusKind === 'success'
                  ? 'bg-success'
                  : 'bg-subtle'
              }`}
            />
            <span className="text-muted">{status}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="px-3 py-1.5 mono text-xs border border-border rounded hover:border-ink transition-colors">
            EN/中 ⇄
          </button>
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            className="flex items-center gap-1.5 mono text-xs text-ink hover:opacity-70"
          >
            <span>★</span>
            <span>GitHub</span>
            <span className="text-muted">↗</span>
          </a>
        </div>
      </div>
    </header>
  )
}
