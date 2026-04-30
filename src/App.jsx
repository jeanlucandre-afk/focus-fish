import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { RunProvider } from './context/RunContext'
import DefineScenario from './screens/DefineScenario'
import SelectMarkets from './screens/SelectMarkets'
import BuildFocusGroups from './screens/BuildFocusGroups'
import RunSimulation from './screens/RunSimulation'
import CompareInsights from './screens/CompareInsights'
import DeepInteraction from './screens/DeepInteraction'
import RegionDetail from './screens/RegionDetail'
import FullReport from './screens/FullReport'

function GlobalShortcuts() {
  const navigate = useNavigate()
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '5') {
        e.preventDefault()
        navigate('/insights')
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '6') {
        e.preventDefault()
        navigate('/interact')
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault()
        navigate('/')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])
  return null
}

// Route fade-in/out wrapper. Each route is keyed on its pathname so
// AnimatePresence runs the exit animation before the next route mounts.
function FadeRoute({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
      style={{ minHeight: '100vh' }}
    >
      {children}
    </motion.div>
  )
}

function AnimatedRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<FadeRoute><DefineScenario /></FadeRoute>} />
        <Route path="/markets" element={<FadeRoute><SelectMarkets /></FadeRoute>} />
        <Route path="/groups" element={<FadeRoute><BuildFocusGroups /></FadeRoute>} />
        <Route path="/run" element={<FadeRoute><RunSimulation /></FadeRoute>} />
        <Route path="/insights" element={<FadeRoute><CompareInsights /></FadeRoute>} />
        <Route path="/insights/region/:regionCode" element={<FadeRoute><RegionDetail /></FadeRoute>} />
        <Route path="/report" element={<FadeRoute><FullReport /></FadeRoute>} />
        <Route path="/interact" element={<FadeRoute><DeepInteraction /></FadeRoute>} />
      </Routes>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <RunProvider>
        <GlobalShortcuts />
        <AnimatedRoutes />
      </RunProvider>
    </BrowserRouter>
  )
}
