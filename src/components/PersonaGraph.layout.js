// Pure layout module — no React/DOM imports so it can be tested in Node directly.
// Computes (x, y) positions for every node in the knowledge graph, plus
// super-region label anchor points. NaN/Infinity coordinates are dropped at
// the safe-setter rather than reaching the SVG renderer.

// Deterministic hash → 0..1
function hash01(s, salt = 0) {
  let h = salt
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return (h % 10000) / 10000
}

// Geographic super-regions — place co-located clusters close to each other on the canvas.
const SUPER_REGION = {
  germany: 'europe', eu: 'europe',
  'us-corporate': 'americas', usa: 'americas',
  emerging: 'global',
  china: 'asia', india: 'asia',
}

// Sunflower placement: each cluster gets a golden-angle spiral of personas around its center.
// Cluster centers grouped by super-region for geographic feel. Featured personas placed first
// (closer to center) and procedural personas fill the outer rings.
export function layoutGraph(nodes, edges, countriesOrder) {
  // Canvas sized for ~10 dots per country at TARGET=10. Was 3600×2400 when the
  // graph ran 1500-dot mass simulations; that left the small-target build
  // looking like specks in a vast empty plane.
  const W = 1800
  const H = 1100
  const positions = new Map()

  // Group personas by country, featured first
  const personasByCountry = {}
  countriesOrder.forEach((c) => { personasByCountry[c] = { featured: [], procedural: [] } })
  for (const n of nodes) {
    if (n.type !== 'Persona') continue
    if (!personasByCountry[n.country]) personasByCountry[n.country] = { featured: [], procedural: [] }
    if (n.kind === 'featured' || n.kind === 'named') personasByCountry[n.country].featured.push(n)
    else personasByCountry[n.country].procedural.push(n)
  }
  const keys = countriesOrder.filter((k) => personasByCountry[k] && (personasByCountry[k].featured.length + personasByCountry[k].procedural.length) > 0)

  // Group keys by super-region; place super-regions across canvas, countries within each.
  const supers = {}
  keys.forEach((k) => {
    const s = SUPER_REGION[k] || 'global'
    if (!supers[s]) supers[s] = []
    supers[s].push(k)
  })
  const superKeys = Object.keys(supers)
  const clusterCenters = {}
  // Tighter horizontal span — clusters were spread too thin at 0.14..0.86,
  // shrink to 0.24..0.76 so adjacent clusters look like one constellation.
  superKeys.forEach((s, si) => {
    const supercx = superKeys.length === 1
      ? W * 0.5
      : W * (0.24 + (0.52 * si) / Math.max(superKeys.length - 1, 1))
    const inThisSuper = supers[s]
    inThisSuper.forEach((k, ki) => {
      // 280 within super to make room for the wider sunflower spiral above.
      const offset = inThisSuper.length === 1 ? 0 : (ki - (inThisSuper.length - 1) / 2) * 280
      const cyOffset = inThisSuper.length === 1 ? 0 : (ki % 2 === 0 ? -90 : 90)
      clusterCenters[k] = { cx: supercx + offset, cy: H * 0.5 + cyOffset, superRegion: s }
    })
  })

  // Sunflower (golden-angle spiral) placement per cluster.
  // SPIRAL_C=24 spreads ~10 dots over a ~80px radius so per-dot name labels
  // don't stack on top of each other. Smaller values pack denser but make
  // labels collide; larger values waste cluster real-estate.
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
  const SPIRAL_C = 24

  const safeSet = (id, x, y) => {
    if (Number.isFinite(x) && Number.isFinite(y)) positions.set(id, { x, y })
  }

  for (const c of keys) {
    const center = clusterCenters[c]
    if (!center || !Number.isFinite(center.cx) || !Number.isFinite(center.cy)) continue
    const all = [...personasByCountry[c].featured, ...personasByCountry[c].procedural]
    all.forEach((p, i) => {
      const k = i + 4
      const angle = k * GOLDEN_ANGLE + hash01(p.id, 7) * 0.15
      const r = SPIRAL_C * Math.sqrt(k)
      safeSet(p.id, center.cx + Math.cos(angle) * r, center.cy + Math.sin(angle) * r)
    })
  }

  for (const n of nodes) {
    if (n.type !== 'Region') continue
    const center = clusterCenters[n.country]
    if (!center) continue
    safeSet(n.id, center.cx, center.cy - 230)
  }

  const superRegionLabels = {}
  for (const s of superKeys) {
    const sCenters = supers[s].map((k) => clusterCenters[k]).filter(Boolean)
    if (sCenters.length === 0) continue
    const cxAvg = sCenters.reduce((acc, c) => acc + c.cx, 0) / sCenters.length
    superRegionLabels[s] = { cx: cxAvg, cy: H * 0.5 - 360 }
  }

  const subject = nodes.find((n) => n.type === 'Brand')
  if (subject) {
    safeSet(subject.id, W * 0.5, H * 0.93)
  }

  return { positions, W, H, superRegionLabels, clusterCenters }
}
