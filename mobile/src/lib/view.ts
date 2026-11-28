import { useMemo } from 'react'
import { canApply, categoryLabel, DATA, type Card, type EarnRule, type Flag } from './data'
import { lookFor } from './cardStyle'
import { pct, rupees, rupeesShort, shortMerchant, shortName, whereFromSay } from './format'
import { rankCards, topCategory, valueCard, type Ranked } from './rank'
import { useApp } from './store'
import type { FaceSpec } from '../three/faceTexture'

export function useRanking() {
  const spend = useApp((s) => s.spend)
  const sort = useApp((s) => s.sort)
  const lifetimeFree = useApp((s) => s.lifetimeFree)
  const canApplyOnly = useApp((s) => s.canApplyOnly)
  return useMemo(() => {
    const res = rankCards(spend, { sort, lifetimeFree, canApplyOnly }, canApply)
    const top = topCategory(spend)
    const total = Object.values(spend).reduce((a, b) => a + b, 0)
    const active = Object.values(spend).filter((v) => v > 0).length
    const earnOnTop = top ? res.ranked.filter((r) => r.parts.some((p) => p.key === top && !p.viaBase && p.monthly > 0)).length : 0
    return { ...res, top, total, active, earnOnTop }
  }, [spend, sort, lifetimeFree, canApplyOnly])
}

export function useValue(card: Card | null): Ranked | null {
  const spend = useApp((s) => s.spend)
  return useMemo(() => (card ? valueCard(card, spend) : null), [card, spend])
}

export const faceFor = (card: Card): FaceSpec => ({
  look: lookFor(card),
  title: shortName(card.name),
  bank: card.bank_name,
  network: card.networks[0],
})

export const MYSTERY_FACE: FaceSpec = {
  look: { bg: '#A98BFF', ink: '#0B0B0E', accent: '#0B0B0E' },
  title: '?? / ??',
  bank: 'Your card',
  mystery: true,
}

/** "10% on Swiggy, up to ₹1,500/mo" */
export function ruleShort(rule: EarnRule, withCap = true) {
  const where = shortMerchant(rule.merchants) ?? (rule.category === 'base' ? 'everything' : categoryLabel(rule.category).toLowerCase())
  const cap = withCap && rule.cap_inr_month ? `, up to ${rupees(rule.cap_inr_month)}/mo` : ''
  return `${pct(rule.value_pct)} on ${where}${cap}`
}

/** Where a rule applies, for the earn list. */
export function ruleWhere(rule: EarnRule) {
  if (rule.category === 'base') return 'All other spends'
  return whereFromSay(rule.say)?.replace(/\s*\(up to.*$/, '') ?? `Any ${categoryLabel(rule.category).toLowerCase()} spend`
}

const SKIP_PILL = new Set(['high_interest'])

export function flagShort(card: Card, f: Flag): string | null {
  switch (f.type) {
    case 'fee_waiver_hard': return `Fee waived only at ${rupeesShort(card.fees.waiver_spend_inr)}/yr`
    case 'fee_no_waiver': return "Fee can't be waived"
    case 'not_available': return 'New applications paused'
    case 'invite_only': return 'Invite only'
    case 'high_forex': return `${pct(card.forex.markup_pct)} extra abroad`
    case 'reward_cap': return 'Rewards hit a cap'
    case 'fee_unknown': return 'Fee not stated'
    case 'data_conflict': return 'Sources disagree'
    default: return SKIP_PILL.has(f.type) ? null : f.say
  }
}

/** Pills for a ranked card: one good, up to two bad, availability first. */
export function pillsFor(r: Ranked, top: string | null) {
  const part = r.parts.find((p) => p.key === top) ?? r.parts[0]
  const good = part?.rule ? ruleShort(part.rule) : null
  const order = ['not_available', 'invite_only', 'fee_no_waiver', 'fee_waiver_hard', 'reward_cap', 'high_forex', 'fee_unknown']
  const rank = (f: Flag) => { const i = order.indexOf(f.type); return i === -1 ? 99 : i }
  const reds = [...r.card.flags.red].sort((a, b) => rank(a) - rank(b))
  const bad = reds.map((f) => flagShort(r.card, f)).filter((x): x is string => !!x).slice(0, 2)
  return { good, bad }
}

/** The text behind a flag, from the card's own data. */
export function receiptFor(card: Card, f: Flag): { text: string | null; source: string; url: string } {
  const fromCA = card.data_quality.sources.includes('cardadvisor')
  const bank = { source: `${card.bank_name} card page`, url: card.url }
  const ca = { source: 'CardAdvisor dataset (CC BY 4.0)', url: card.data_quality.cardadvisor_url ?? DATA.attribution.cardadvisor?.url ?? card.url }
  switch (f.type) {
    case 'fee_waiver_hard':
    case 'fee_no_waiver':
    case 'easy_waiver':
      return {
        text: card.fees.waiver_text
          ?? [card.fees.annual_text, card.fees.waiver_spend_inr ? `Waived if you spend ${rupees(card.fees.waiver_spend_inr)} a year` : null].filter(Boolean).join(' · '),
        ...bank,
      }
    case 'fee_unknown':
      return { text: 'The bank page does not state a clear fee.', ...bank }
    case 'high_forex':
    case 'low_forex':
      return { text: card.forex.text, ...(card.forex.text ? bank : ca) }
    case 'high_interest':
      return { text: card.interest_text, ...bank }
    case 'reward_cap': {
      const capped = card.rewards?.earn.filter((e) => e.cap_inr_month != null).map((e) => e.say) ?? []
      return { text: capped.join(' · ') || null, ...(fromCA ? ca : bank) }
    }
    case 'lifetime_free':
      return { text: [card.fees.joining_text, card.fees.annual_text].filter(Boolean).join(' / '), ...bank }
    case 'strong_base_rate':
      return { text: card.rewards?.earn.find((e) => e.category === 'base')?.say ?? null, ...(fromCA ? ca : bank) }
    default:
      return { text: typeof f.quote === 'string' ? f.quote : f.quote?.join(' · ') ?? null, ...(fromCA ? ca : bank) }
  }
}

export const bankCount = new Set(DATA.cards.map((c) => c.bank)).size
