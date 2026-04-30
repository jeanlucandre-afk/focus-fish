// Mock chat engine — keyword routing + persona-trait shaping.
// No real LLM. All responses pre-written templates parameterized by the persona.

import { getMessages, getSentiment } from './data'

const TOPIC_RULES = [
  { keys: ['price', 'cost', 'expensive', 'cheap', '价格', '便宜', '贵', 'pricing', 'दाम'], topic: 'price' },
  { keys: ['compete', 'rival', 'competitor', 'alternative', '对手', 'instead'], topic: 'competition' },
  { keys: ['recommend', 'suggest', 'advise', 'should i', 'worth', 'recommend'], topic: 'recommend' },
  { keys: ['quality', 'taste', 'feel', 'experience', 'flavor', '味道', '品质'], topic: 'quality' },
  { keys: ['friend', 'family', 'share', 'tell', 'gift', '朋友', '家人'], topic: 'social' },
  { keys: ['ad', 'marketing', 'campaign', 'commercial', '广告', '营销'], topic: 'marketing' },
  { keys: ['concern', 'worry', 'problem', 'risk', '担心', 'खतरा'], topic: 'concerns' },
  { keys: ['buy', 'purchase', 'order', '购买', '买'], topic: 'purchase' },
]

function classifyTopic(text) {
  const lower = (text || '').toLowerCase()
  for (const rule of TOPIC_RULES) {
    if (rule.keys.some((k) => lower.includes(k.toLowerCase()))) return rule.topic
  }
  return 'general'
}

function pickSentimentLean(persona) {
  // Weight by persona values
  const skeptical = persona.values.some((v) => /skeptic|frugal|tech-savvy/i.test(v))
  const enthusiast = persona.values.some((v) => /trend|brand-conscious|career/i.test(v))
  if (skeptical && !enthusiast) return 'negative'
  if (enthusiast && !skeptical) return 'positive'
  return 'neutral'
}

const PERSONA_TEMPLATES = {
  china: {
    price: {
      positive: ['这个价位 是合理的 比同类型产品有竞争力', '价格不算高 性价比可以接受'],
      negative: ['对比国货品牌还是偏贵 不划算', '价格策略一般 没有惊喜'],
      neutral: ['价格中规中矩 看产品力如何', '看促销吧 现在原价我会观望'],
    },
    competition: {
      positive: ['作为国际品牌 至少品控有保障 国货还在追赶', '对比其他选项 这个还算靠谱'],
      negative: ['国产竞品有更好的选择 没必要执着这个品牌', '比亚迪/华为 这些本土品牌更值得支持'],
      neutral: ['市场上选项很多 看各家对手怎么打这一仗', '会观察一段时间再决定'],
    },
    recommend: {
      positive: ['会推荐给朋友 特别是生活方式类的圈子', '同事如果问起 我会说值得一试'],
      negative: ['不会主动推荐 自己用了再说', '我妈那个年代的人就别推荐了'],
      neutral: ['看具体场景 不一定每个人都合适', '可以试试 但不强烈推荐'],
    },
    quality: {
      positive: ['细节做得不错 质感比预期高', '体验是有惊喜的 用过的人都会有共鸣'],
      negative: ['做工还需要打磨 距离顶级品牌还有差距', '细看会发现一些瑕疵'],
      neutral: ['基本面OK 没什么大毛病 也没什么亮点', '中规中矩'],
    },
    social: {
      positive: ['已经分享到朋友圈 反响不错 准备再买几份', '送朋友的话适合年轻人圈层'],
      negative: ['不会送家人 长辈可能不太能理解', '自己用就好 不需要分享'],
      neutral: ['家人可能感兴趣 但要看场景', '看具体送给谁'],
    },
    marketing: {
      positive: ['投放策略做得很好 在小红书/抖音都看到', '抓住了Z世代的情绪点 营销团队水平在线'],
      negative: ['投放很多 但内容深度不够 同质化严重', '广告做得多 不代表产品好'],
      neutral: ['营销动作中规中矩 没有特别出圈的内容', '看下一波campaign怎么打'],
    },
    concerns: {
      positive: ['暂时没看到大的问题 可以放心尝试', '小问题肯定有 但整体可控'],
      negative: ['含量、安全、长期使用都是问题 需要谨慎', '还是观望吧 不想做小白鼠'],
      neutral: ['有几个细节我会持续关注', '看后续用户反馈再说'],
    },
    purchase: {
      positive: ['已经下单了 等到货分享体验', '准备买一份试试'],
      negative: ['再看看吧 不急', '过段时间降价了再考虑'],
      neutral: ['会再观察一段时间', '可能会买 但不是马上'],
    },
    general: {
      positive: ['整体看好 期待后续', '有想法 这次出手是对的'],
      negative: ['没什么特别感觉 看看再说', '没让我有付费冲动'],
      neutral: ['观望吧 看看市场反应', '中规中矩的事情 不评价'],
    },
  },
  usa: {
    price: {
      positive: ['Honestly the price is fair given what you get. Worth it.', "$3 isn't bad for a daily driver. I'll grab one weekly."],
      negative: ['Way overpriced for what it actually is. Hard pass.', 'Not paying that. Same product is half the price somewhere else.'],
      neutral: ['Price is fine. Not amazing, not terrible.', "Fair-ish. I'd want to see it on sale."],
    },
    competition: {
      positive: ['Compared to alternatives this is actually pretty differentiated.', "I've tried the competitors. This one wins on at least two dimensions."],
      negative: ['The other brands solve this problem better and for less. Why pick this?', 'Competitors have caught up. This is no longer special.'],
      neutral: ['Depends what you compare it to. In some lanes it wins, in others not.', 'Crowded category. Hard to stand out anymore.'],
    },
    recommend: {
      positive: ["Yeah I'd recommend it. Already told my partner about it.", "Slack-channel-worthy recommendation. I'd send the link."],
      negative: ["Wouldn't recommend. There are better options.", 'Save your money for something else.'],
      neutral: ["I'd say try it once. Not a strong rec either way.", "Depends on the person. Not everyone will care."],
    },
    quality: {
      positive: ['Quality is genuinely good. I was surprised.', "Build feels solid. They didn't cheap out on the details."],
      negative: ['Quality is meh. Cuts corners where it matters.', 'Looks fine but you can tell where they saved money.'],
      neutral: ['Quality is what you\'d expect at this price point. Nothing crazy.', 'Average. Does the job.'],
    },
    social: {
      positive: ["I'd buy one for my sister. She'd love it.", "Already posted about it. Got like 12 likes from friends."],
      negative: ["Not the kind of thing I'd give as a gift, no.", 'Wouldn\'t share — too niche for most people I know.'],
      neutral: ["Some friends would care, others wouldn't.", 'Depends who. Mom would hate it, sister would love it.'],
    },
    marketing: {
      positive: ['The campaign actually lands. Good copywriting, real people, doesn\'t feel forced.', "Whoever runs their social is earning their salary. Genuinely good."],
      negative: ["Marketing is the only good thing about it. The product doesn't live up.", 'Paid for the same ad three times in 24 hours. Diminishing returns.'],
      neutral: ['Marketing is fine. Hits the basics.', 'Standard stuff. Nothing memorable.'],
    },
    concerns: {
      positive: ["No big concerns. They've thought about the obvious stuff.", "The risks here are pretty minor."],
      negative: ['Yeah I have concerns. Sustainability, sourcing, all sketchy.', "I'd dig into the fine print before committing."],
      neutral: ['A few things to watch. Nothing dealbreaking yet.', 'Wait-and-see for me.'],
    },
    purchase: {
      positive: ["I'm in. Ordering tonight.", "Already bought it. No regrets so far."],
      negative: ["Not buying. Maybe in a year if they fix the issues.", "Hard no for now."],
      neutral: ["I'll think about it.", "Maybe. Need to see one in person first."],
    },
    general: {
      positive: ["Overall: into it. Nice to see something interesting in this space.", "Solid. Would back the team behind this."],
      negative: ['Not for me. Pass.', "Underwhelming. Expected more given the hype."],
      neutral: ["It's fine. Time will tell.", "Wait and see for me."],
    },
  },
  india: {
    price: {
      positive: ['The price is reasonable. Good value for the segment.', "If they hold this price in tier-2 cities, it'll move serious volume."],
      negative: ["Pricing is too aspirational. Most people can't justify it.", "Cheaper alternatives exist. Why this specifically?"],
      neutral: ["Price is OK. Will depend on what regional discounting they do.", "Mid-range. Not premium, not budget."],
    },
    competition: {
      positive: ["Competitors have less variety. This one wins on options.", "Reliance/Tata don't quite have this yet. Window is open."],
      negative: ["Indian brands offer better value at this price. Mahindra/Tata/Bajaj.", 'Why import when domestic options are improving every quarter?'],
      neutral: ["Crowded space. Need to see how distribution shapes up.", "Several options exist. This is one of them."],
    },
    recommend: {
      positive: ["Family WhatsApp group already heard about this from me.", "Will recommend. Already sharing in my circle."],
      negative: ["Not recommending. My family would think it's a waste.", "Hard to recommend without seeing real-world reliability."],
      neutral: ["Depends on the person. Not for everyone.", "Maybe — case by case."],
    },
    quality: {
      positive: ["Quality is genuinely good. International standard.", "Solid build. Trust the brand on this."],
      negative: ["Quality is fine but service network is the real concern.", "Build is OK. Long-term durability unproven in Indian conditions."],
      neutral: ["Quality matches expectations. Nothing extraordinary.", "Decent. Not class-leading."],
    },
    social: {
      positive: ["Sharing in family group. Cousin will probably get one too.", "Will tell colleagues. They'll appreciate the heads-up."],
      negative: ["Not the kind of thing my family would value.", "Won't share. Niche audience only."],
      neutral: ["Some in my circle will care, others won't.", "Family-dependent."],
    },
    marketing: {
      positive: ["Marketing is well-localized. They actually understand India.", "Hindi voiceover instead of dubbed English = chef's kiss."],
      negative: ["Generic global marketing. Doesn't account for local nuances.", "Tier-1 metro framing only. Misses tier-2/3 entirely."],
      neutral: ["Marketing hits the basics. Nothing standout for India.", "Average campaign. Could be better localized."],
    },
    concerns: {
      positive: ["Few concerns. They've done their homework on India.", "No major red flags yet."],
      negative: ["Service network, after-sales, language support — many concerns.", "Infrastructure in India isn't ready for this. Will frustrate users."],
      neutral: ["A couple of things I'm watching. Will see how they evolve.", "Some questions still."],
    },
    purchase: {
      positive: ["I'm buying. Already booked / pre-ordered.", "Yes, getting one. The cousin is too."],
      negative: ["Not for me right now. Maybe next year.", "Won't buy. Sticking with what I have."],
      neutral: ["Considering. Need a few more weeks to decide.", "Maybe. Talking to family first."],
    },
    general: {
      positive: ["Overall positive. India needs more options like this.", "Good for the market. Healthy competition."],
      negative: ["Not impressed. Would pass.", "Doesn't feel built-for-India."],
      neutral: ["Wait and see. Indian market changes fast.", "Time will tell. Tracking it."],
    },
  },
}

function pickFromTemplates(country, topic, sentimentLean) {
  const t = PERSONA_TEMPLATES[country] || PERSONA_TEMPLATES.usa
  const block = t[topic] || t.general
  const lean = block[sentimentLean] || block.neutral
  return lean[Math.floor(Math.random() * lean.length)]
}

export function generatePersonaReply(persona, countryCode, prompt, scenarioId) {
  const topic = classifyTopic(prompt)
  const lean = pickSentimentLean(persona)
  const reply = pickFromTemplates(countryCode, topic, lean)
  return {
    text: reply,
    topic,
    sentiment: lean,
    timestamp: new Date().toISOString(),
  }
}

const REPORT_ANSWERS = {
  risk: [
    'The biggest risk for this scenario is divergent reception across markets. China shows strong positive signal (71%) driven by gen-z women on Xiaohongshu/Douyin, but the US trails at 41% with Reddit/Twitter skepticism dominating the conversation. India is bullish (68%) but pricing strategy is the unlock — current tier-1-only positioning leaves volume on the table.',
    'Top three risks: (1) Health/sugar concerns from older personas across all markets, (2) Domestic-brand framing in China and India ("why not local?"), (3) Resale/early-buyer protests if pricing changes (Tesla scenario showed this pattern).',
  ],
  positive: [
    'Strongest positive signals come from younger personas (gen-z and millennials) on visual platforms (Xiaohongshu, Instagram, Douyin). The packaging-photogenic angle is repeatedly mentioned. Recommend doubling down on visual creator partnerships.',
    'India shows the most cross-demographic positive alignment (68%, broad age range). Tier-1 metro brand-aspirational signal + tier-2 price-sensitive enthusiasm both present.',
  ],
  concern: [
    'Top concerns flagged: (1) Sugar/health content (parents in all markets), (2) Pricing in tier-2/tier-3 India, (3) Domestic alternative framing in China and India.',
    'Marcus Williams (US) and Tyler Brooks (US) raise sustained skepticism about ingredient lists and "limited edition" marketing tactics. This skepticism is amplified on Reddit threads.',
  ],
  advocate: [
    'Top brand advocates: Lin Xue (China, Xiaohongshu/Douyin creator, 24), Priya Sharma (India, Bangalore SMB owner, 26), Sarah Chen (US, Austin UX researcher, 31). All three cite specific reasons and would actively share with their networks.',
    'These three personas combined represent ~24% of the simulated reach. Worth focusing seeding/preview-product investment here.',
  ],
  compare: [
    'Sentiment delta: +30 points between China (71% positive) and US (41%). India sits at 68%. The cultural reading: visual-first cultures (China) and price-conscious-enthusiast cultures (India) lean positive; skeptic/individualist culture (US) trails.',
    'In short: China is your hype market, India is your volume market, US is your skeptic market. Different go-to-market in each.',
  ],
  go: [
    'Recommended GTM sequencing: (1) China first (limited-edition tier-1 launch with Xiaohongshu seeding, 4-week window), (2) India second (multi-tier pricing strategy, ShareChat/WhatsApp localization), (3) US last (target asian-american-major-metro markets, lean into cocktail-mixer angle revealed by Jamie Rodriguez).',
  ],
  default: [
    "Let me look at the simulation data... the strongest signal is the 30-point sentiment delta between China and the US, with India sitting in between. The cultural framing matters more than the product itself in this scenario.",
    "Based on the focus group transcripts, the patterns I see are: China leans positive on visual/cultural appeal, US leans skeptical on health and corporate-marketing concerns, India leans price-pragmatic. Want me to drill into any of these?",
  ],
}

export function reportAgentReply(question) {
  const lower = (question || '').toLowerCase()
  const route = lower.includes('risk') || lower.includes('concern') || lower.includes('worry')
    ? 'risk'
    : lower.includes('positive') || lower.includes('strength') || lower.includes('advocate') || lower.includes('fan')
    ? 'advocate'
    : lower.includes('compare') || lower.includes('vs') || lower.includes('delta') || lower.includes('difference')
    ? 'compare'
    : lower.includes('top concern') || lower.includes('flag')
    ? 'concern'
    : lower.includes('positive')
    ? 'positive'
    : lower.includes('go-to-market') || lower.includes('launch') || lower.includes('roll out') || lower.includes('strategy')
    ? 'go'
    : 'default'

  const pool = REPORT_ANSWERS[route] || REPORT_ANSWERS.default
  return pool[Math.floor(Math.random() * pool.length)]
}

// Generate a follow-up reply that references the persona's original survey answer.
// surveyAnswer can be either a number (1-5) or a string (multiple-choice option).
export function surveyFollowupReply(persona, countryCode, surveyQuestion, surveyAnswer, userPrompt, scenarioId) {
  const topic = (function classify() {
    const lower = (userPrompt || '').toLowerCase()
    if (/price|cost|dollar|expensive|cheap|fair|value/i.test(lower)) return 'price'
    if (/recommend|share|tell|friend|family/i.test(lower)) return 'recommend'
    if (/concern|worry|risk|bad/i.test(lower)) return 'concerns'
    if (/quality|taste|feel|experience/i.test(lower)) return 'quality'
    if (/why|reason|because/i.test(lower)) return 'general'
    return 'general'
  })()

  // Determine sentiment lean from survey answer.
  let lean = 'neutral'
  if (typeof surveyAnswer === 'number') {
    if (surveyAnswer >= 4) lean = 'positive'
    else if (surveyAnswer <= 2) lean = 'negative'
  } else if (typeof surveyAnswer === 'string') {
    const a = surveyAnswer.toLowerCase()
    if (/great|fair|steal|nothing|good/.test(a)) lean = 'positive'
    else if (/expensive|pricey|concern|health|trust/.test(a)) lean = 'negative'
    else lean = 'neutral'
  }

  // Reuse the country/topic/lean templates and add a contextual lead-in.
  const t = (typeof PERSONA_TEMPLATES !== 'undefined' && PERSONA_TEMPLATES[countryCode]) || null
  let body = ''
  if (t) {
    const block = t[topic] || t.general
    const lines = block[lean] || block.neutral
    body = lines[Math.floor(Math.random() * lines.length)]
  } else {
    body = "Honestly, that's about where I'm at — happy to expand if you have specifics."
  }

  const leadIns = {
    positive: countryCode === 'china'
      ? '我之前给的评分比较高 — 主要原因是: '
      : countryCode === 'india'
      ? 'Like I said in the survey — my answer was on the higher side. The main reason: '
      : "Like I said in the survey, I rated this on the higher side. The thing is: ",
    negative: countryCode === 'china'
      ? '我之前评分比较低 — 主要顾虑是: '
      : countryCode === 'india'
      ? 'My survey answer was on the lower side, so to be straight with you: '
      : "Yeah, I gave a lower rating in the survey. The thing pulling it down for me: ",
    neutral: countryCode === 'china'
      ? '我之前的评分中规中矩 — 因为: '
      : countryCode === 'india'
      ? 'I was on the fence in the survey. To unpack it a bit: '
      : "I sat in the middle on the survey. The reason: ",
  }

  return {
    text: leadIns[lean] + body,
    topic,
    sentiment: lean,
    surveyAnswer,
    timestamp: new Date().toISOString(),
  }
}

// Suggested follow-up prompts based on the survey answer.
export function suggestedFollowups(surveyAnswer, surveyQuestion) {
  if (typeof surveyAnswer === 'number') {
    if (surveyAnswer <= 2) return [
      `What would push it from ${surveyAnswer} to a 4?`,
      'What\'s the single biggest issue for you?',
      'Is there a price or change that would flip your view?',
    ]
    if (surveyAnswer >= 4) return [
      'What got you to a high rating?',
      'Who else in your circle would feel this way?',
      'Any concern that could pull you back to a 3?',
    ]
    return [
      'What would push you to a 4 or 5?',
      'What\'s the biggest hesitation?',
      'How does this compare to alternatives?',
    ]
  }
  // string answer
  const a = String(surveyAnswer).toLowerCase()
  if (a.includes('expensive') || a.includes('pricey')) return [
    'What price would feel fair?',
    'Is there a tier where you\'d be tempted?',
    'Are competitors better priced?',
  ]
  if (a.includes('health') || a.includes('ingredients')) return [
    'Which ingredient concerns you most?',
    'Would a healthier variant change your mind?',
    'How much do you trust the labeling?',
  ]
  if (a.includes('great') || a.includes('steal') || a.includes('nothing')) return [
    'What stood out the most?',
    'Who else would care about this?',
    'Anything they should add?',
  ]
  return [
    'Why this answer specifically?',
    'What would change your mind?',
    'What did the brand miss?',
  ]
}

export function surveyResponseFor(persona, countryCode, question, options, scenarioId) {
  const lean = pickSentimentLean(persona)
  const sentiment = getSentiment(countryCode, scenarioId)
  if (options && options.length) {
    // Multiple choice: bias by sentiment lean
    const ranges = {
      positive: [0, Math.ceil(options.length * 0.4)],
      neutral: [Math.floor(options.length * 0.3), Math.ceil(options.length * 0.7)],
      negative: [Math.floor(options.length * 0.6), options.length - 1],
    }
    const [lo, hi] = ranges[lean] || ranges.neutral
    const idx = Math.max(0, Math.min(options.length - 1, lo + Math.floor(Math.random() * (hi - lo + 1))))
    return { type: 'choice', value: options[idx], lean }
  }
  // Numeric (1-5 scale)
  const score = lean === 'positive' ? 4 + Math.floor(Math.random() * 2)
    : lean === 'negative' ? 1 + Math.floor(Math.random() * 2)
    : 2 + Math.floor(Math.random() * 3)
  return { type: 'scale', value: score, lean }
}
