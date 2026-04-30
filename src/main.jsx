import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// StrictMode disabled in dev: it double-mounts components, doubling the cost of
// PersonaGraph's initial render and effect chain. With ~95+ SVG elements and several
// RAF loops, the doubled mount was driving /run into Page Unresponsive territory.
// Production already runs without StrictMode behavior, so disabling is safe for the demo.
createRoot(document.getElementById('root')).render(<App />)
