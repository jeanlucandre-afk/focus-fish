import china from '../data/china.json'
import usa from '../data/usa.json'
import india from '../data/india.json'
import germany from '../data/regions/germany.json'
import eu from '../data/regions/eu.json'
import usCorporate from '../data/regions/us-corporate.json'
import emerging from '../data/regions/emerging.json'
import scenariosData from '../data/scenarios.json'

// Country-axis pool (consumer scenarios)
export const COUNTRIES = { china, usa, india, germany, eu, 'us-corporate': usCorporate, emerging }
export const COUNTRY_LIST = [china, usa, india]
export const SCENARIOS = scenariosData.scenarios

export const COUNTRY_ORDER = ['china', 'usa', 'india']

// Region-axis pool (stakeholder scenarios)
export const REGIONS = { germany, eu, 'us-corporate': usCorporate, emerging }
export const REGION_LIST = [germany, eu, usCorporate, emerging]
export const REGION_ORDER = ['germany', 'eu', 'us-corporate', 'emerging']

// Stakeholder roles for stakeholder-dimensioned scenarios
export const STAKEHOLDER_ROLES = [
  { id: 'consumer', label: 'Consumer', icon: '🛒', desc: 'Buys / boycotts the brand' },
  { id: 'employee', label: 'Employee', icon: '💼', desc: 'Works at Schwarz today' },
  { id: 'talent', label: 'Talent', icon: '🎯', desc: 'Considering a role here' },
  { id: 'partner', label: 'Business Partner', icon: '🤝', desc: 'Supplier / B2B / distributor' },
  { id: 'press', label: 'Press', icon: '📰', desc: 'Journalists / media coverage' },
  { id: 'regulator', label: 'Regulator', icon: '⚖️', desc: 'Policy / government / EU bodies' },
  { id: 'investor', label: 'Investor', icon: '📈', desc: 'ESG analysts / fund managers' },
  { id: 'ngo', label: 'NGO / Activist', icon: '🌱', desc: 'Climate / civil-society groups' },
]

export function isStakeholderScenario(scenario) {
  if (!scenario) return false
  return Array.isArray(scenario.dimensions) && scenario.dimensions.includes('stakeholder')
}

export function getRegionsForScenario(scenarioId) {
  const s = SCENARIOS.find((x) => x.id === scenarioId)
  if (!s) return COUNTRY_ORDER
  return s.regions || COUNTRY_ORDER
}

export function getStakeholdersForScenario(scenarioId) {
  const s = SCENARIOS.find((x) => x.id === scenarioId)
  return s?.stakeholders || []
}

// Cell-level data for stakeholder scenarios
export function getCellInsights(regionCode, stakeholder, scenarioId) {
  const region = COUNTRIES[regionCode]
  return region?.scenarios?.[scenarioId]?.cells?.[stakeholder] ?? null
}

// Agent reasoning + recommendations
export function getAgentReasoning(scenarioId) {
  const s = SCENARIOS.find((x) => x.id === scenarioId)
  return s?.agentReasoning ?? null
}

export function getRecommendedAudiences(scenarioId) {
  const s = SCENARIOS.find((x) => x.id === scenarioId)
  return s?.defaultRecommendedAudiences ?? []
}

export function getSubFocusGroups(scenarioId) {
  const s = SCENARIOS.find((x) => x.id === scenarioId)
  return s?.subFocusGroups ?? []
}

// Count personas matching a (region, audience) cell
export function countPersonasInCell(regionCode, stakeholder) {
  const region = COUNTRIES[regionCode]
  if (!region) return 0
  return (region.personas || []).filter((p) => p.stakeholderRole === stakeholder).length
}

// Aggregate sentiment by audience across selected cells
export function aggregateSentimentByAudience(scenarioId, selectedCells) {
  const out = {}
  for (const region of Object.keys(selectedCells || {})) {
    const audiences = selectedCells[region] || []
    for (const audience of audiences) {
      const cell = getCellInsights(region, audience, scenarioId)
      if (!cell) continue
      if (!out[audience]) out[audience] = { sum: 0, count: 0, regions: [] }
      out[audience].sum += cell.sentiment
      out[audience].count++
      out[audience].regions.push({ region, sentiment: cell.sentiment })
    }
  }
  // Compute averages
  const result = {}
  for (const audience of Object.keys(out)) {
    result[audience] = {
      avg: Math.round(out[audience].sum / out[audience].count),
      count: out[audience].count,
      regions: out[audience].regions,
    }
  }
  return result
}

// ----- PROCEDURAL PERSONA POOLS -----
// Compact name pools per region. Used for procedural persona generation so that
// every dot in the graph is a real persona with name/age/role/city/quote (not anonymous shadows).

const FIRST_NAMES = {
  china: ['Liu', 'Wang', 'Chen', 'Zhang', 'Yang', 'Zhao', 'Wu', 'Sun', 'Lin', 'Xu', 'Min', 'Bin', 'Tao', 'Mei', 'Hong', 'Jie', 'Hao', 'Yan', 'Qing', 'Bo', 'Yu', 'Hua', 'Lei', 'Ping', 'Fang', 'Jin', 'Lan', 'Mei', 'Ning', 'Rui', 'Shu', 'Ting', 'Wei', 'Xin', 'Yao', 'Zhen', 'Cong', 'Gang', 'Kun', 'Long'],
  usa: ['Mary', 'John', 'Alex', 'Bob', 'Sarah', 'Mike', 'Tom', 'Anna', 'Mark', 'Paul', 'Kate', 'Dave', 'Eli', 'Beth', 'Ryan', 'Emma', 'Owen', 'Zoe', 'Cole', 'Jade', 'Liam', 'Ava', 'Noah', 'Mia', 'Lucas', 'Sophia', 'Ethan', 'Olivia', 'James', 'Isabella', 'Daniel', 'Charlotte', 'Henry', 'Amelia', 'Jackson', 'Harper', 'Aiden', 'Evelyn', 'Sebastian', 'Abigail'],
  india: ['Raj', 'Anil', 'Pri', 'Asha', 'Vik', 'Neha', 'Dev', 'Rita', 'Aman', 'Maya', 'Kar', 'Suni', 'Adi', 'Jya', 'Mil', 'Roh', 'Tanvi', 'Ishan', 'Divya', 'Arnav', 'Aditya', 'Anaya', 'Arjun', 'Diya', 'Vihaan', 'Saanvi', 'Reyansh', 'Anika', 'Krishna', 'Pari', 'Aarav', 'Ira', 'Vivaan', 'Aadhya', 'Atharv', 'Riya', 'Kabir', 'Myra', 'Ayaan', 'Zara'],
  germany: ['Anna', 'Ben', 'Eva', 'Max', 'Lea', 'Mia', 'Jan', 'Lisa', 'Paul', 'Tim', 'Lara', 'Finn', 'Greta', 'Noah', 'Ida', 'Ole', 'Mara', 'Jonas', 'Hanna', 'Leo', 'Sophie', 'Felix', 'Emma', 'Lukas', 'Klara', 'Niklas', 'Luisa', 'Henrik', 'Marlene', 'Erik', 'Pia', 'Theo', 'Frieda', 'Elias', 'Annika', 'David', 'Charlotte', 'Sebastian', 'Helena', 'Moritz'],
  eu: ['Sofie', 'Luca', 'Emma', 'Henk', 'Mateo', 'Julia', 'Paolo', 'Karin', 'Piotr', 'Maria', 'Jens', 'Aino', 'Ola', 'Tomi', 'Laura', 'Marc', 'Eva', 'Niko', 'Lina', 'Iris', 'Andreas', 'Sara', 'Janne', 'Elena', 'Hans', 'Margot', 'Filip', 'Anika', 'Tomas', 'Klara', 'Hugo', 'Adela', 'Ivan', 'Petra', 'Bruno', 'Tess', 'Kasper', 'Sven', 'Greta', 'Pieter'],
  'us-corporate': ['Alex', 'Jordan', 'Sam', 'Dana', 'Lee', 'Ash', 'Bri', 'River', 'Cam', 'Taylor', 'Logan', 'Riley', 'Casey', 'Quinn', 'Drew', 'Avery', 'Sage', 'Reese', 'Ellis', 'Morgan', 'Parker', 'Skyler', 'Charlie', 'Rowan', 'Devon', 'Phoenix', 'Hayden', 'Emerson', 'Finley', 'Kendall', 'Marlowe', 'Peyton', 'Sutton', 'Wren', 'Blair', 'Carter', 'Dakota', 'Eden', 'Frankie', 'Grey'],
  emerging: ['Mariana', 'Arif', 'Sipho', 'Lucas', 'Juana', 'Ana', 'Priya', 'Cristian', 'Renata', 'Diego', 'Thabo', 'Zara', 'Camila', 'Joaquín', 'Nia', 'Tomás', 'Yara', 'Carla', 'Sofia', 'Mateus', 'Lerato', 'Mohammed', 'Aisha', 'Khaled', 'Fatima', 'Hassan', 'Layla', 'Omar', 'Salma', 'Yusuf', 'Beatriz', 'Rafael', 'Daniela', 'Pedro', 'Gabriela', 'Felipe', 'Valentina', 'André', 'Bianca', 'Vinicius'],
}

const LAST_NAMES = {
  china: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Wu', 'Zhou', 'Xu', 'Sun', 'Ma', 'Zhu', 'Hu', 'Guo', 'He', 'Lin', 'Gao', 'Luo', 'Song', 'Tang', 'Han', 'Feng', 'Deng', 'Cao', 'Peng', 'Zeng', 'Xiao', 'Tian'],
  usa: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson'],
  india: ['Sharma', 'Verma', 'Patel', 'Singh', 'Kumar', 'Gupta', 'Reddy', 'Iyer', 'Mehta', 'Joshi', 'Desai', 'Khan', 'Shah', 'Rao', 'Kapoor', 'Malhotra', 'Bose', 'Chopra', 'Saxena', 'Trivedi', 'Bhatia', 'Banerjee', 'Pillai', 'Nair', 'Chatterjee', 'Mukherjee', 'Das', 'Roy', 'Sen', 'Ghosh'],
  germany: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Hartmann', 'Lange', 'Schmitt', 'Werner', 'Schmitz', 'Krause', 'Meier'],
  eu: ['Janssen', 'Dubois', 'Rossi', 'García', 'Smith', 'Novak', 'Kowalski', 'Andersson', 'Virtanen', 'Nielsen', 'Bergmann', 'Lefebvre', 'Romano', 'Fernández', 'Jensen', 'Lindqvist', 'Korhonen', 'De Vries', 'Moreau', 'Greco', 'Sánchez', 'Hansen', 'Karlsson', 'Mäkinen', 'Pedersen', 'Schmid', 'Bernard', 'Conti', 'Martín', 'Larsen'],
  'us-corporate': ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Martin', 'Jackson', 'Lee', 'White', 'Harris', 'Clark', 'Lewis', 'Walker', 'Hall', 'Young', 'King', 'Wright', 'Scott', 'Green', 'Adams', 'Baker', 'Nelson', 'Carter'],
  emerging: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Lima', 'Costa', 'Ferreira', 'Rodríguez', 'González', 'Méndez', 'Vargas', 'Torres', 'Castro', 'Mendoza', 'Ndlovu', 'Mokoena', 'Khumalo', 'Dlamini', 'Naidoo', 'Mahmoud', 'El-Sayed', 'Hassan', 'Ali', 'Ibrahim', 'Mansour', 'Saleh', 'Abdullah', 'Karim', 'Yusuf'],
}

const CITIES = {
  china: ['Shanghai', 'Beijing', 'Shenzhen', 'Chengdu', 'Guangzhou', 'Hangzhou', 'Wuhan', 'Xi\'an', 'Chongqing', 'Tianjin', 'Suzhou', 'Nanjing'],
  usa: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'Austin', 'Seattle', 'Denver'],
  india: ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Surat', 'Lucknow', 'Kanpur'],
  germany: ['Berlin', 'Hamburg', 'Munich', 'Cologne', 'Frankfurt', 'Stuttgart', 'Düsseldorf', 'Leipzig', 'Dortmund', 'Essen', 'Bremen', 'Hannover'],
  eu: ['Brussels', 'Paris', 'Rome', 'Madrid', 'Amsterdam', 'Vienna', 'Warsaw', 'Stockholm', 'Helsinki', 'Copenhagen', 'Lisbon', 'Athens'],
  'us-corporate': ['New York', 'San Francisco', 'Boston', 'Chicago', 'Seattle', 'Austin', 'Los Angeles', 'Washington DC', 'Atlanta', 'Houston', 'Denver', 'Miami'],
  emerging: ['São Paulo', 'Mexico City', 'Buenos Aires', 'Lagos', 'Cairo', 'Johannesburg', 'Nairobi', 'Jakarta', 'Manila', 'Bogotá', 'Lima', 'Istanbul'],
}

// Title pool per stakeholder role per scenario
const ROLE_POOL = {
  'schwarz-co2': {
    consumer: ['barista', 'warehouse worker', 'music teacher', 'freelance designer', 'hospital orderly', 'retired mechanic', 'graduate student', 'baker', 'mortgage broker', 'yoga instructor'],
    employee: ['cashier', 'logistics coordinator', 'department lead', 'store manager', 'forklift operator', 'HR business partner', 'shift supervisor', 'category buyer', 'IT support analyst', 'sustainability officer'],
    talent: ['MBA candidate', 'sustainability fellow', 'data science intern', 'logistics graduate', 'product designer', 'engineering manager', 'recent ESG grad', 'PhD researcher', 'business analyst', 'climate consultant'],
    partner: ['supplier rep', 'logistics partner', 'packaging vendor', 'distribution lead', 'wholesale buyer', 'CSR consultant', 'B2B account manager', 'compliance auditor', 'cleantech founder', 'fleet operator'],
    press: ['regional reporter', 'TV producer', 'freelance correspondent', 'business desk editor', 'climate beat reporter', 'newsletter writer', 'investigative journalist', 'sustainability blogger', 'wire-service stringer', 'podcaster'],
    regulator: ['EU Commission staffer', 'Bafin analyst', 'CSRD reviewer', 'Bundeskartellamt advisor', 'climate policy aide', 'green bonds analyst', 'antitrust investigator', 'consumer protection officer', 'tax authority auditor', 'ESG compliance lead'],
    investor: ['ESG fund analyst', 'climate hedge PM', 'pension fund officer', 'sell-side analyst', 'buy-side researcher', 'family office director', 'venture partner', 'sovereign wealth analyst', 'sustainable bonds trader', 'climate quant'],
    ngo: ['campaign organizer', 'climate researcher', 'field volunteer', 'comms director', 'policy researcher', 'student organizer', 'investigative analyst', 'community lead', 'fundraising coordinator', 'litigation paralegal'],
  },
  'coke-launch': {
    consumer: ['student', 'office worker', 'freelancer', 'parent', 'gym regular', 'late-shift worker', 'local creator', 'driver', 'shop assistant', 'retiree'],
    influencer: ['lifestyle creator', 'food blogger', 'fitness influencer', 'TikTok host', 'beauty creator', 'gaming streamer', 'mom blogger', 'review channel', 'meme account', 'student creator'],
    critic: ['nutritionist', 'health blogger', 'consumer advocate', 'environmentalist', 'longtime detractor', 'former insider', 'taste critic', 'parent activist', 'dental hygienist', 'wellness coach'],
    family: ['young parent', 'sibling', 'grandparent', 'cousin', 'aunt', 'uncle', 'in-law', 'house-share roommate', 'partner', 'foster parent'],
    friend: ['college mate', 'coworker', 'neighbor', 'workout buddy', 'team mate', 'club member', 'bandmate', 'classmate', 'gaming friend', 'old friend'],
    shopkeeper: ['bodega owner', 'kiosk operator', 'corner-store clerk', 'supermarket cashier', 'gas-station attendant', 'café owner', 'tobacconist', 'roadside vendor', 'convenience-store manager', 'street stall'],
  },
  'tesla-price': {
    consumer: ['rideshare driver', 'commuter', 'tech worker', 'engineer', 'remote worker', 'salesperson', 'real-estate agent', 'consultant', 'small business owner', 'freelancer'],
    owner: ['Model 3 owner', 'Model Y owner', 'Model S long-time', 'Cybertruck pre-orderer', 'recent buyer', 'two-Tesla family', 'CPO buyer', 'fleet owner', 'leaseholder', 'switched-from-BMW'],
    analyst: ['equity research', 'auto sector analyst', 'EV thesis investor', 'short seller', 'sell-side strategist', 'macro analyst', 'auto industry consultant', 'energy transition fund', 'commodities analyst', 'retail trader'],
    critic: ['traditional automaker engineer', 'union organizer', 'consumer advocate', 'safety researcher', 'longtime skeptic', 'environmental critic', 'investor critic', 'former employee', 'cult-of-personality detractor', 'price-cut frustrated owner'],
    fan: ['Cybertruck enthusiast', 'EV evangelist', 'r/teslamotors regular', 'Model 3 fanboy', 'longtime stockholder', 'community moderator', 'meetup host', 'wrap-shop founder', 'mod creator', 'YouTube reviewer'],
    dealer: ['Ford dealer', 'GM dealer', 'Toyota dealer', 'Hyundai dealer', 'BMW dealer', 'used-EV specialist', 'finance manager', 'sales rep', 'general manager', 'dealership owner'],
  },
  'olympic-ad': {
    consumer: ['casual viewer', 'late-night watcher', 'family viewer', 'streaming subscriber', 'sports fan', 'recreational athlete', 'student', 'office worker', 'freelancer', 'parent'],
    athlete: ['college athlete', 'masters competitor', 'former pro', 'Olympic hopeful', 'youth coach', 'D-I scholarship holder', 'club rower', 'masters swimmer', 'amateur boxer', 'track athlete'],
    fan: ['Olympics super-fan', 'dedicated viewer', 'team-USA loyalist', 'medal-tracker', 'underdog rooter', 'live-tweeter', 'broadcast-clip clipper', 'obscure-event fan', 'opening-ceremony fan', 'athletics fan'],
    parent: ['youth-sports parent', 'coach parent', 'soccer parent', 'gymnastics parent', 'track-meet parent', 'dance-mom', 'hockey parent', 'swimming parent', 'travel-team parent', 'grandparent guardian'],
    critic: ['ad-skeptic', 'cynic', 'commentator', 'comms researcher', 'ad-industry insider', 'critic columnist', 'media-bias watcher', 'IOC critic', 'human-rights advocate', 'doping-watch journalist'],
    creator: ['highlight-reel editor', 'sports YouTuber', 'TikTok analyst', 'newsletter writer', 'podcast host', 'meme creator', 'short-form analyst', 'Strava influencer', 'live-streaming caster', 'fan-cam creator'],
  },
}

// Quote templates per scenario × stakeholder role.
// Tokens: {name}, {city}, {role} are substituted.
const QUOTE_TEMPLATES = {
  'schwarz-co2': {
    consumer: [
      'I\'ll believe the CO₂ numbers when an independent auditor signs off — until then, marketing.',
      'They cut emissions but raised yogurt prices. {city} families notice.',
      'Honestly, I just want a straight answer about what changes for the products I buy.',
      'If they\'re serious, show me the supply-chain breakdown — not a glossy PDF.',
    ],
    employee: [
      'Internal comms said one thing, the press release says another. We\'re tired.',
      'Store-level training on sustainability would help — most of us hear it first from customers.',
      'They want carbon-neutral but won\'t fund the LED retrofit my store asked for two years.',
      'Proud when it\'s real. Just want it to actually mean something for our day-to-day.',
    ],
    talent: [
      'I want to work somewhere serious about climate — this is a checkbox or it\'s real?',
      'Glassdoor reviews say one thing about culture. The CSR report says another. Which is true?',
      'If sustainability is core, where\'s the function in the org chart?',
      'I applied to the sustainability team. The job description was 80% reporting, 20% impact.',
    ],
    partner: [
      'They\'re asking us to absorb compliance costs without adjusting the contract terms.',
      'New CO₂ targets cascade to suppliers. Whose margin pays for it?',
      'We can hit the new spec — but the timeline assumes we already have the data systems.',
      'B2B partners need a clearer roadmap, not just a press release.',
    ],
    press: [
      'The 28% claim doesn\'t reconcile with their CSRD filing. Asking for clarification.',
      '"Net zero" is doing a lot of work in this release. Need to know scope and baseline.',
      'Why does this disclosure happen now, two weeks before earnings?',
      'Independent verification language is missing from the executive summary.',
    ],
    regulator: [
      'Under CSRD this language needs explicit Scope 3 boundaries — the release is ambiguous.',
      'We\'ll be reviewing the methodology. Press releases don\'t replace audited disclosure.',
      'Comparable to peers? The baseline year matters and it\'s not stated.',
      'Greenwashing precedent makes vague claims actionable. Counsel will note that.',
    ],
    investor: [
      'Disclosure quality is improving. Methodology still lags Tesco and Carrefour.',
      'Scope 3 is the question. Without it, this is a 28% improvement on 30% of emissions.',
      'I\'ll model this into the ESG screen but I\'m not raising the price target.',
      'Pension committee asked about transition risk — this release answers half of it.',
    ],
    ngo: [
      'Until they publish the underlying methodology, this is a marketing claim, not progress.',
      'Their CSRD filing tells a different story. We\'ll be highlighting the gap.',
      'Local stores still ship plastic-wrapped produce flown from three continents away.',
      'Pre-emptive press releases are the new playbook. We\'re onto it.',
    ],
  },
  'coke-launch': {
    consumer: [
      '{name} from {city} — tried the new flavor at the corner shop. Not bad.',
      'Will try once. Not switching brands over an ad campaign.',
      'My kid saw the ad and now wants it. That\'s the whole strategy.',
      'Tastes like every limited-edition flavor for the past 5 years.',
    ],
    influencer: [
      'Brand sent the kit. I\'ll review honestly — sponsored or not.',
      'New flavor unboxing today. Ratings on the comm.',
      'PR list this week is ridiculous. Three Coke variants.',
      'Posted the unboxing — engagement is decent for a beverage launch.',
    ],
    critic: [
      'Sugar content is unchanged from the regular variant. Skip if you\'re reading labels.',
      'Marketing budget on this is bigger than my city\'s health-ed budget.',
      'New flavor, same nutrition concerns. Limit to one per day if at all.',
      'The "made with real X" claim needs a much closer read.',
    ],
    family: [
      'My niece wants to try it. We\'ll buy a single can, not a six-pack.',
      'Mom gets the new flavors before me — embarrassing.',
      'House rule: one new soft-drink per quarter. This is it.',
      'The whole family\'s opinion: meh. Better than the last variant though.',
    ],
    friend: [
      'Group chat consensus: tastes like cherry coke pretending to be new.',
      'Bought a 6-pack to share. Mixed reviews from the squad.',
      'Met up at the kiosk to try it. {city} verdict: 6/10.',
      'Friends say try it cold, not at room temperature.',
    ],
    shopkeeper: [
      '{name}\'s shop in {city}: stocked four cases, sold three by Friday.',
      'Distributor pushed the launch hard. Margins are tight on these.',
      'Customers ask about it once. Then they go back to their usual.',
      'Shelf-space negotiation was rough. Pulled two slow-movers to make room.',
    ],
  },
  'tesla-price': {
    consumer: [
      'Cut another $2k right after I bought. Lesson learned: never buy at launch.',
      'Tempted now. Was waiting for under $40k.',
      'Rideshare margin gets better at this price. Tempted to swap from my Camry.',
      '{city} charging infrastructure is the real bottleneck, not price.',
    ],
    owner: [
      'Resale just took another hit. Frustrated but understand the strategy.',
      'I\'m up on stock, down on car value. Net flat I guess.',
      'Got mine before this round of cuts. Salty.',
      'Range hasn\'t improved. Just price drops to clear inventory.',
    ],
    analyst: [
      'Margin pressure increases. Auto gross margin will compress in Q3.',
      'Volume growth assumed. Pricing power was overstated by the bulls.',
      'Demand-elasticity question: is this a price-discovery exercise or panic?',
      'Reiterating sell. Target unchanged.',
    ],
    critic: [
      'Price is still high relative to comparable EVs from established makers.',
      'Cuts come from the same playbook every quarter. No new news here.',
      'Quality issues unaddressed. Price isn\'t the problem.',
      'Brand premium is gone. They\'re competing on price now, not innovation.',
    ],
    fan: [
      'Best EV at this price. Argue with me.',
      'Cuts mean adoption. More on the road = better network effects.',
      '{city} TSLA owners club: thrilled, more friends will join.',
      'Stock dipped, car got cheaper. Bought more shares.',
    ],
    dealer: [
      'Customers walking in asking why our EVs cost more. Tough conversations.',
      'Trade-ins from Tesla owners are showing up. Their net pricing is brutal.',
      'OEM partner asked us not to discount further. Hard no from corporate.',
      'Used Tesla market is flooded. Pricing is a mess.',
    ],
  },
  'olympic-ad': {
    consumer: [
      'Ad made me cry. That\'s the strategy and it worked.',
      'Skipped through it. Olympics ads are background noise now.',
      'Kid asked why the music is sad. Hard to explain.',
      'Saved on TikTok. Will probably watch the full ad later.',
    ],
    athlete: [
      'Captured the grind authentically. Not the usual Olympic glamour shots.',
      'Athletes\' faces look real. Whoever cast this knew what they were doing.',
      'Music choice is on point. Pre-meet warmup playlist material.',
      'Production value is high. Sponsorship dollars at work.',
    ],
    fan: [
      'Top-3 Olympic ad of the decade. Mark it down.',
      'Saving for opening ceremony watch party.',
      'Who\'s the athlete in the rowing shot? Need to follow.',
      'Comparing to {brand}\'s last cycle — they upped their game.',
    ],
    parent: [
      'Showed it to my daughter before practice. Worked.',
      'Wholesome. Not preachy. Hard line to walk and they did.',
      'Reminded me why we drive 90 minutes to the rink at 5am.',
      'Sport-mom support group sharing it nonstop today.',
    ],
    critic: [
      'Emotional manipulation, well-crafted. Critique still applies.',
      'Whose Olympics is this — the athletes\' or the brand\'s?',
      'Ignored the labor questions around the host country. Conveniently.',
      'Solid production. Average ethics.',
    ],
    creator: [
      'Already cut a 15s reaction. Posting tonight.',
      'Frame-by-frame breakdown coming Sunday.',
      'Pacing in the second half is off — but emotionally the climax lands.',
      'This is a top-of-funnel ad. Built for sharing not selling.',
    ],
  },
}

// Stakeholder roles relevant per scenario — used as node subtype for color.
const SCENARIO_ROLES = {
  'schwarz-co2': ['consumer', 'employee', 'press', 'regulator', 'investor', 'ngo', 'talent', 'partner'],
  'coke-launch': ['consumer', 'influencer', 'critic', 'family', 'friend', 'shopkeeper'],
  'tesla-price': ['consumer', 'owner', 'analyst', 'critic', 'fan', 'dealer'],
  'olympic-ad': ['consumer', 'athlete', 'fan', 'parent', 'critic', 'creator'],
}

// Role weighting per scenario — first 3 roles in the list get more weight (default audience focus)
const ROLE_WEIGHTS_DEFAULT = [3, 2, 2, 1, 1, 1, 1, 1] // top roles get more procedural personas

// Deterministic hash for procedural seeding
function _hash01(s, salt = 0) {
  let h = salt | 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return (h % 10000) / 10000
}

function _ageFromBucket(seed) {
  // Bucket distribution: genZ 25%, millennial 35%, genX 25%, boomer 15%
  if (seed < 0.25) return 18 + Math.floor(seed * 4 / 0.25 * 7) // 18-25
  if (seed < 0.60) return 26 + Math.floor((seed - 0.25) / 0.35 * 14) // 26-40
  if (seed < 0.85) return 41 + Math.floor((seed - 0.60) / 0.25 * 14) // 41-55
  return 56 + Math.floor((seed - 0.85) / 0.15 * 16) // 56-72
}

function _platformsForAge(age, seed) {
  const POOLS = {
    genZ: ['TikTok', 'Instagram', 'Snapchat', 'Discord', 'BeReal', 'YouTube Shorts'],
    millennial: ['Instagram', 'Twitter/X', 'LinkedIn', 'Reddit', 'Facebook', 'YouTube'],
    genX: ['Facebook', 'LinkedIn', 'Twitter/X', 'YouTube', 'WhatsApp'],
    boomer: ['Facebook', 'YouTube', 'WhatsApp', 'LinkedIn'],
  }
  let bucket = 'millennial'
  if (age <= 25) bucket = 'genZ'
  else if (age <= 40) bucket = 'millennial'
  else if (age <= 55) bucket = 'genX'
  else bucket = 'boomer'
  const pool = POOLS[bucket]
  const count = 2 + Math.floor(seed * 2)
  const picks = new Set()
  // Hull-Dobell LCG (a=9301, c=49297, m=233280). MUST run on an integer seed —
  // the previous version kept `s` as a float and got stuck in a tiny 0.21–0.25
  // window, so `Math.floor(s * pool.length)` always returned the same index and
  // the loop never grew `picks` past size 1 → infinite hang at TARGET≥10.
  let s = (Math.floor(seed * 233280) | 0) % 233280
  if (s < 0) s += 233280
  // Belt-and-braces iteration cap so a future seed quirk can't ever hang again.
  for (let i = 0; i < 64 && picks.size < count && picks.size < pool.length; i++) {
    s = (s * 9301 + 49297) % 233280
    picks.add(pool[s % pool.length])
  }
  return Array.from(picks)
}

// Procedural persona generator — deterministic, used to fill the graph
// with named personas (full metadata + quote) instead of anonymous shadow dots.
export function generateProceduralPersonas(country, count, scenarioId) {
  const firstNames = FIRST_NAMES[country] || FIRST_NAMES.usa
  const lastNames = LAST_NAMES[country] || LAST_NAMES.usa
  const cities = CITIES[country] || ['Unknown']
  const roles = SCENARIO_ROLES[scenarioId] || ['consumer']
  const rolePool = ROLE_POOL[scenarioId] || {}
  const quotes = QUOTE_TEMPLATES[scenarioId] || {}

  // Build weighted role list (top roles appear more often)
  const weightedRoles = []
  roles.forEach((r, i) => {
    const w = ROLE_WEIGHTS_DEFAULT[i] || 1
    for (let j = 0; j < w; j++) weightedRoles.push(r)
  })

  const out = []
  for (let i = 0; i < count; i++) {
    const seedKey = `${country}:${scenarioId}:${i}`
    const s1 = _hash01(seedKey, 1)
    const s2 = _hash01(seedKey, 7)
    const s3 = _hash01(seedKey, 13)
    const s4 = _hash01(seedKey, 19)
    const s5 = _hash01(seedKey, 23)
    const s6 = _hash01(seedKey, 29)

    const firstName = firstNames[Math.floor(s1 * firstNames.length)]
    const lastName = lastNames[Math.floor(s2 * lastNames.length)]
    const city = cities[Math.floor(s3 * cities.length)]
    const role = weightedRoles[Math.floor(s4 * weightedRoles.length)]
    const titles = rolePool[role] || ['observer']
    const title = titles[Math.floor(s5 * titles.length)]
    const age = _ageFromBucket(s6)
    const platforms = _platformsForAge(age, s1)
    const quoteList = quotes[role] || ['{name} from {city} weighs in.']
    const quoteRaw = quoteList[Math.floor(s2 * quoteList.length)]
    const fullName = `${firstName} ${lastName}`
    const quote = quoteRaw.replace(/\{name\}/g, fullName).replace(/\{city\}/g, city).replace(/\{role\}/g, title)

    out.push({
      id: `proc-${country}-${i}`,
      name: fullName,
      nameRoman: fullName,
      age,
      role: title,
      city,
      stakeholderRole: role,
      platforms,
      values: [],
      quote,
      kind: 'procedural',
    })
  }
  return out
}

// Target node count per cluster for the graph build. ~30 × 4 regions = ~120 nodes.
// (Tuned for SVG render performance — higher counts freeze Chrome during layout.)
export const TARGET_PERSONAS_PER_COUNTRY = 10

// Build a richer knowledge graph for the simulation canvas.
// Returns { nodes, edges } with personas + entities and many relationships.
// Featured personas (hand-crafted in regions/*.json) are placed first;
// procedural personas top up to `target` per cluster (defaults to TARGET_PERSONAS_PER_COUNTRY).
// `target` is parameterized so tests can sweep TARGET=5..30 without re-importing.
export function buildKnowledgeGraph(scenarioId, countries, selectedPersonas = null, target = TARGET_PERSONAS_PER_COUNTRY) {
  const nodes = []
  const edges = []
  const seenIds = new Set()

  // Hard cap on edges so a future config explosion can't make the graph unrenderable.
  // Lifted from 500 → 1500 to keep peer/cross-region connections visible at TARGET≥100.
  const EDGE_CAP = 1500
  function addNode(n) {
    if (seenIds.has(n.id)) return
    seenIds.add(n.id)
    nodes.push(n)
  }
  function addEdge(s, t, rel) {
    if (s === t) return
    if (edges.length >= EDGE_CAP) return
    edges.push({ id: `${s}->${t}:${rel}`, source: s, target: t, label: rel })
  }

  // 1. Persona pool — featured (selected) + procedural top-up
  const allPersonas = []
  countries.forEach((c) => {
    const country = COUNTRIES[c]
    if (!country) return
    const sel = selectedPersonas?.[c] ?? country.personas.map((p) => p.id)
    const featured = country.personas.filter((p) => sel.includes(p.id))
    featured.forEach((p) => {
      addNode({
        id: `p:${p.id}`,
        type: 'Persona',
        label: p.nameRoman,
        country: c,
        kind: 'featured',
        meta: { age: p.age, role: p.role, city: p.city, role_type: p.stakeholderRole, quote: p.values?.join(', ') || '' },
      })
      allPersonas.push({ id: `p:${p.id}`, country: c, persona: p, isFeatured: true })
    })
    // Top up with procedural personas
    const need = Math.max(0, target - featured.length)
    const procedural = generateProceduralPersonas(c, need, scenarioId)
    procedural.forEach((p) => {
      const id = `p:${p.id}`
      addNode({
        id,
        type: 'Persona',
        label: p.nameRoman,
        country: c,
        kind: 'procedural',
        meta: { age: p.age, role: p.role, city: p.city, role_type: p.stakeholderRole, quote: p.quote, platforms: p.platforms },
      })
      allPersonas.push({ id, country: c, persona: p, isFeatured: false })
    })
  })

  // 2. Region anchor nodes
  countries.forEach((c) => addNode({ id: `r:${c}`, type: 'Region', label: COUNTRIES[c]?.name || c, country: c, kind: 'anchor' }))

  // 3. Subject brand anchor
  const SUBJECT = {
    'schwarz-co2': { id: 'subj:schwarz', label: 'Schwarz Group', type: 'Brand' },
    'coke-launch': { id: 'subj:coke', label: 'Coca-Cola', type: 'Brand' },
    'tesla-price': { id: 'subj:tesla', label: 'Tesla', type: 'Brand' },
    'olympic-ad': { id: 'subj:nike', label: 'Nike', type: 'Brand' },
  }
  const subject = SUBJECT[scenarioId]
  if (subject) addNode({ ...subject, kind: 'anchor' })

  // 4a. Persona → Region (every persona affiliated with its region)
  allPersonas.forEach((p) => addEdge(p.id, `r:${p.country}`, 'AFFILIATED_WITH'))

  // 4b. Persona → Subject (role-typed stance toward brand)
  if (subject) {
    allPersonas.forEach((p, i) => {
      const role = p.persona.stakeholderRole
      let rel = 'COMMENTS_ON'
      if (role === 'ngo' || role === 'critic') rel = 'OPPOSES'
      else if (role === 'investor' || role === 'partner' || role === 'employee' || role === 'talent' || role === 'fan' || role === 'amplifier') rel = 'AFFILIATED_WITH'
      else if (role === 'press') rel = 'REPORTS_ON'
      else if (role === 'regulator') rel = 'REGULATES'
      else if (i % 5 === 0) rel = 'OPPOSES'
      else if (i % 7 === 0) rel = 'ADVOCATES_FOR'
      addEdge(p.id, subject.id, rel)
    })
  }

  // 4c. Region → Subject
  if (subject) countries.forEach((c) => addEdge(`r:${c}`, subject.id, 'AFFILIATED_WITH'))

  // 4d. Intra-region peer edges (~1 per persona) — keeps total under ~4k for 1500 nodes
  const personasByCountry = {}
  allPersonas.forEach((p) => {
    if (!personasByCountry[p.country]) personasByCountry[p.country] = []
    personasByCountry[p.country].push(p)
  })
  const PEER_RELS = ['SHARES_PLATFORM_WITH', 'INFLUENCED_BY', 'RESPONDS_TO', 'AFFILIATED_WITH', 'COMMENTS_ON']
  Object.entries(personasByCountry).forEach(([c, list]) => {
    list.forEach((p, i) => {
      const s1 = _hash01(p.id, 31)
      const j1 = Math.floor(s1 * list.length)
      if (j1 !== i) addEdge(p.id, list[j1].id, PEER_RELS[Math.floor(s1 * PEER_RELS.length)])
    })
  })

  // 4e. Cross-region sparse edges (every 11th persona)
  const CROSS_RELS = ['RESPONDS_TO', 'OPPOSES', 'INFLUENCED_BY']
  allPersonas.forEach((p, i) => {
    if (i % 11 !== 0) return
    const others = allPersonas.filter((x) => x.country !== p.country)
    if (others.length === 0) return
    const s = _hash01(p.id, 67)
    const target = others[Math.floor(s * others.length)]
    addEdge(p.id, target.id, CROSS_RELS[Math.floor(s * CROSS_RELS.length)])
  })

  return { nodes, edges }
}
export function aggregateRegionSummary(regionCode, scenarioId, selectedCells) {
  const audiences = selectedCells?.[regionCode] || []
  let sum = 0
  let count = 0
  let bestAudience = null
  let bestSentiment = -999
  let worstAudience = null
  let worstSentiment = 999
  const audienceData = []
  for (const a of audiences) {
    const cell = getCellInsights(regionCode, a, scenarioId)
    if (!cell) continue
    sum += cell.sentiment
    count++
    audienceData.push({ audience: a, ...cell })
    if (cell.sentiment > bestSentiment) {
      bestSentiment = cell.sentiment
      bestAudience = a
    }
    if (cell.sentiment < worstSentiment) {
      worstSentiment = cell.sentiment
      worstAudience = a
    }
  }
  return {
    avg: count ? Math.round(sum / count) : 0,
    count,
    bestAudience,
    bestSentiment,
    worstAudience,
    worstSentiment,
    audienceData,
  }
}

export function getCountry(code) {
  return COUNTRIES[code]
}

export function getScenario(id) {
  return SCENARIOS.find((s) => s.id === id)
}

export function getMessages(countryCode, scenarioId) {
  const country = getCountry(countryCode)
  const scenario = country?.scenarios?.[scenarioId]
  if (!scenario) return []
  return scenario.messages.map((m) => ({
    ...m,
    persona: country.personas.find((p) => p.id === m.personaId),
  }))
}

export function getSentiment(countryCode, scenarioId) {
  return getCountry(countryCode)?.scenarios?.[scenarioId]?.sentiment ?? { positive: 0, neutral: 0, negative: 0 }
}

export function getInsights(countryCode, scenarioId) {
  return getCountry(countryCode)?.scenarios?.[scenarioId]?.insights ?? []
}

export function getTopQuotes(countryCode, scenarioId) {
  return getCountry(countryCode)?.scenarios?.[scenarioId]?.topQuotes ?? []
}

// DiceBear avatar URL — deterministic from persona id
export function avatarUrl(personaId, country = 'china') {
  const styles = { china: 'notionists', usa: 'lorelei', india: 'avataaars-neutral' }
  const style = styles[country] || 'notionists'
  return `https://api.dicebear.com/7.x/${style}/svg?seed=${encodeURIComponent(personaId)}&backgroundColor=ffe6c9,c0aede,b6e3f4,d1d4f9&radius=50`
}

export function countryColor(code) {
  return { china: 'var(--china)', usa: 'var(--usa)', india: 'var(--india)' }[code] || 'var(--ink)'
}

// ----- Ontology / topic catalogs (used by RunSimulation Phase A & B) -----

export const ENTITY_TYPES = [
  'Persona', 'Brand', 'Platform', 'Demographic',
  'ValueArchetype', 'Region', 'Language', 'MediaChannel', 'CulturalTrope',
]

export const RELATION_TYPES = [
  'RESPONDS_TO', 'SHARES_PLATFORM_WITH', 'INFLUENCED_BY',
  'BELONGS_TO_DEMOGRAPHIC', 'OPPOSES', 'ADVOCATES_FOR',
]

export const TOPIC_CLUSTERS = [
  'Brand Loyalty', 'Price Sensitivity', 'Trend Adoption', 'Family Influence',
  'Regional Identity', 'Platform Preference', 'Aesthetic Taste', 'Trust in Institutions',
]

// Channel split per country — used by Phase C session cards
export const COUNTRY_CHANNELS = {
  china: {
    public: ['Weibo', 'Douyin', 'Xiaohongshu', 'Bilibili'],
    private: ['WeChat', 'Group DMs'],
  },
  usa: {
    public: ['Twitter/X', 'Reddit', 'Instagram', 'TikTok'],
    private: ['DMs', 'Discord'],
  },
  india: {
    public: ['Twitter/X', 'Instagram', 'YouTube Shorts'],
    private: ['WhatsApp', 'ShareChat', 'DMs'],
  },
  germany: {
    public: ['LinkedIn', 'Twitter/X', 'Spiegel Online', 'Tagesschau'],
    private: ['Xing', 'Group DMs'],
  },
  eu: {
    public: ['LinkedIn', 'Politico', 'Reuters', 'EURACTIV'],
    private: ['Group DMs'],
  },
  'us-corporate': {
    public: ['LinkedIn', 'Twitter/X', 'WSJ', 'Bloomberg'],
    private: ['Reddit', 'DMs'],
  },
  emerging: {
    public: ['Twitter/X', 'Local press', 'LinkedIn'],
    private: ['WhatsApp', 'Group DMs'],
  },
}

export function isPublicPlatform(country, platform) {
  const ch = COUNTRY_CHANNELS[country]
  if (!ch) return true
  return ch.public.some((p) => p.toLowerCase() === platform.toLowerCase())
}

// Combined cross-country message stream sorted by timestamp
export function getCombinedMessageStream(countries, scenarioId, selectedPersonas = null) {
  const all = []
  for (const c of countries) {
    const msgs = getMessages(c, scenarioId)
    msgs.forEach((m, i) => {
      if (selectedPersonas?.[c] && !selectedPersonas[c].includes(m.personaId)) return
      all.push({ ...m, country: c, originalIndex: i })
    })
  }
  // Sort by time string lexically — works for HH:MM strings
  all.sort((a, b) => (a.time || '').localeCompare(b.time || ''))
  return all
}

// Synthetic cross-country events. Each entry: at message index N (in combined stream),
// a persona from country X references content from country Y.
// Returns small array of {atIndex, fromCountry, toCountry, label} entries.
export function getCrossTalkEvents(combinedStream) {
  if (combinedStream.length < 6) return []
  const events = []
  // Anchor a few events at deterministic indices
  const anchors = [
    Math.floor(combinedStream.length * 0.25),
    Math.floor(combinedStream.length * 0.45),
    Math.floor(combinedStream.length * 0.65),
    Math.floor(combinedStream.length * 0.85),
  ]
  const others = ['china', 'usa', 'india']
  for (const i of anchors) {
    const here = combinedStream[i]
    if (!here) continue
    const from = here.country
    const target = others.find((c) => c !== from)
    events.push({
      atIndex: i,
      fromCountry: from,
      toCountry: target,
      label: `${from.toUpperCase()}→${target.toUpperCase()} cross-talk`,
    })
  }
  return events
}
