// eslint-disable-next-line @typescript-eslint/no-require-imports
const raw = require('../../../data/cards.app.json')

export type CategoryKey = string

export interface Category {
  key: CategoryKey
  label: string
  emoji?: string
  synonyms: string[]
}

export interface EarnRule {
  category: CategoryKey
  merchants: string[] | null
  kind: string
  value_pct: number | null
  point_value_inr?: number | null
  cap_inr_month: number | null
  cap_inr_year: number | null
  say: string
  source?: string
}

export interface Flag {
  type: string
  severity?: 'high' | 'medium' | 'low'
  say: string
  quote?: string | string[]
}

export interface Card {
  id: string
  bank: string
  bank_name: string
  name: string
  url: string
  image_url: string
  description: string
  segment: string
  networks: string[]
  tags: string[]
  availability: 'open' | 'paused' | 'invite_only' | null
  fees: {
    joining_inr: number | null
    annual_inr: number | null
    joining_text: string | null
    annual_text: string | null
    waiver_spend_inr: number | null
    waiver_text: string | null
    lifetime_free?: boolean
  }
  forex: { markup_pct: number | null; text: string | null }
  interest_monthly_pct: number | null
  interest_text: string | null
  rewards: {
    currency: string
    point_value_inr: number | null
    base_value_pct: number | null
    best_value_pct: number | null
    earn: EarnRule[]
    excluded?: CategoryKey[]
  } | null
  key_benefits: string[]
  flags: { red: Flag[]; green: Flag[] }
  data_quality: {
    sources: string[]
    cardadvisor_url: string | null
    missing: string[]
  }
}

interface AppData {
  generated_on: string
  source_generated_on: string
  attribution: Record<string, { text: string; url: string; license: string; license_url: string }>
  categories: Category[]
  cards: Card[]
}

export const DATA = raw as unknown as AppData

/** Real spend categories, "base" (everything else) excluded. */
export const CATEGORIES = DATA.categories.filter((c) => c.key !== 'base')
export const CARDS = DATA.cards.filter((c) => c.segment !== 'business')
export const CARD_BY_ID = new Map(DATA.cards.map((c) => [c.id, c]))

const catByKey = new Map(DATA.categories.map((c) => [c.key, c]))
export const categoryLabel = (key: CategoryKey) =>
  key === 'base' ? 'Everything else' : (catByKey.get(key)?.label ?? key)

/** Map free text ("swiggy", "petrol") to a category key. */
export function matchCategory(query: string): CategoryKey | null {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return null
  for (const c of CATEGORIES) {
    if (c.label.toLowerCase().includes(q) || c.key.includes(q)) return c.key
    if (c.synonyms.some((s) => s.includes(q) || q.includes(s))) return c.key
  }
  return null
}

export const isPaused = (c: Card) =>
  c.availability === 'paused' || c.flags.red.some((f) => f.type === 'not_available')
export const isInviteOnly = (c: Card) =>
  c.availability === 'invite_only' || c.flags.red.some((f) => f.type === 'invite_only')
export const canApply = (c: Card) => !isPaused(c) && !isInviteOnly(c)
