import { CARDS, type Card, type CategoryKey, type EarnRule } from './data'

/** Monthly spend in ₹ per category key. */
export type Spend = Record<CategoryKey, number>

export interface Part {
  key: CategoryKey
  spend: number
  rule: EarnRule | null
  /** true when the card has no rule for this category and the base rate applied */
  viaBase: boolean
  monthly: number
}

export interface Ranked {
  card: Card
  yearly: number
  net: number
  parts: Part[]
  capped: boolean
}

const capOf = (r: EarnRule) =>
  r.cap_inr_month ?? (r.cap_inr_year != null ? r.cap_inr_year / 12 : Infinity)

/** Rules a card applies to a category: its own, else its base rate. */
export function rulesFor(card: Card, key: CategoryKey): { rules: EarnRule[]; viaBase: boolean } {
  const earn = card.rewards?.earn ?? []
  if (card.rewards?.excluded?.includes(key)) return { rules: [], viaBase: false }
  const own = earn.filter((r) => r.category === key && r.value_pct != null)
  if (own.length) return { rules: own, viaBase: false }
  return { rules: earn.filter((r) => r.category === 'base' && r.value_pct != null), viaBase: true }
}

/** Best single rule for a category at a spend (cap-aware). */
export function bestRule(card: Card, key: CategoryKey, spend = 0): EarnRule | null {
  const { rules } = rulesFor(card, key)
  let best: EarnRule | null = null
  let bestVal = -1
  for (const r of rules) {
    const v = spend > 0 ? Math.min((spend * r.value_pct!) / 100, capOf(r)) : r.value_pct!
    if (v > bestVal) { bestVal = v; best = r }
  }
  return best
}

/** DATA_SPEC ranking: per category pick the best rule, then apply each rule's cap once. */
export function valueCard(card: Card, spend: Spend): Ranked | null {
  if (!card.rewards || !card.rewards.earn.length) return null
  const parts: Part[] = []
  const perRule = new Map<EarnRule, number>()
  for (const [key, s] of Object.entries(spend)) {
    if (!s) continue
    const { viaBase } = rulesFor(card, key)
    const rule = bestRule(card, key, s)
    const raw = rule ? (s * rule.value_pct!) / 100 : 0
    parts.push({ key, spend: s, rule, viaBase, monthly: raw })
    if (rule) perRule.set(rule, (perRule.get(rule) ?? 0) + raw)
  }
  if (!parts.length) return null
  let monthly = 0
  let capped = false
  for (const [rule, raw] of perRule) {
    const cap = capOf(rule)
    if (raw > cap) {
      capped = true
      // scale the parts that used this rule down to the cap
      const k = cap / raw
      parts.forEach((p) => { if (p.rule === rule) p.monthly *= k })
    }
    monthly += Math.min(raw, cap)
  }
  const yearly = monthly * 12
  return { card, yearly, net: yearly - (card.fees.annual_inr ?? 0), parts, capped }
}

export type SortMode = 'value' | 'fee' | 'flags'

export interface RankOptions {
  sort: SortMode
  lifetimeFree: boolean
  canApplyOnly: boolean
}

export function rankCards(spend: Spend, opts: RankOptions, canApply: (c: Card) => boolean) {
  const ranked: Ranked[] = []
  const unpriced: Card[] = []
  for (const card of CARDS) {
    if (opts.canApplyOnly && !canApply(card)) continue
    if (opts.lifetimeFree && !(card.fees.joining_inr === 0 && card.fees.annual_inr === 0)) continue
    const r = valueCard(card, spend)
    if (r && r.yearly > 0 && (opts.sort !== 'value' || r.net > 0)) ranked.push(r)
    else if (!card.rewards) unpriced.push(card)
  }
  // 'value' = what you keep after the yearly fee; gross value breaks ties
  const byValue = (a: Ranked, b: Ranked) => b.net - a.net || b.yearly - a.yearly || a.card.name.localeCompare(b.card.name)
  const fee = (r: Ranked) => r.card.fees.annual_inr ?? Infinity
  if (opts.sort === 'value') ranked.sort(byValue)
  if (opts.sort === 'fee') ranked.sort((a, b) => fee(a) - fee(b) || byValue(a, b))
  if (opts.sort === 'flags') ranked.sort((a, b) => a.card.flags.red.length - b.card.flags.red.length || byValue(a, b))
  return { ranked, unpriced }
}

/** The category the user spends most on. */
export function topCategory(spend: Spend): CategoryKey | null {
  let top: CategoryKey | null = null
  for (const [k, v] of Object.entries(spend)) if (v > 0 && (top == null || v > spend[top])) top = k
  return top
}
