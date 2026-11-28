import { canApply, categoryLabel, type Card } from './data'
import { pct, rupees, rupeesShort, shortName } from './format'
import { bestRule, valueCard } from './rank'

export type Win = 'l' | 'r' | 't'
export interface Row { label: string; l: string; r: string; win: Win }

const cmp = (a: number | null, b: number | null, higher: boolean, tieWithin = 0): Win => {
  if (a == null && b == null) return 't'
  if (a == null) return 'r'
  if (b == null) return 'l'
  if (Math.abs(a - b) <= tieWithin) return 't'
  return (a > b) === higher ? 'l' : 'r'
}

export function duel(l: Card, r: Card, spend: Record<string, number>, top: string | null) {
  const vl = valueCard(l, spend), vr = valueCard(r, spend)
  const rate = (c: Card, k: string) => {
    const rule = bestRule(c, k)
    return rule?.value_pct ?? null
  }
  const rows: Row[] = []
  rows.push({ label: 'Back on your spend / yr', l: vl ? rupees(vl.yearly) : '—', r: vr ? rupees(vr.yearly) : '—', win: cmp(vl?.yearly ?? null, vr?.yearly ?? null, true) })
  const cats = Object.entries(spend).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k)
  for (const k of [top, cats.find((c) => c !== top)].filter(Boolean) as string[]) {
    const a = rate(l, k), b = rate(r, k)
    rows.push({ label: k === 'utilities' ? 'Bills' : categoryLabel(k), l: pct(a), r: pct(b), win: cmp(a, b, true) })
  }
  const bl = rate(l, 'base'), br = rate(r, 'base')
  rows.push({ label: 'Everything else', l: pct(bl), r: pct(br), win: cmp(bl, br, true) })
  rows.push({ label: 'Yearly fee', l: rupees(l.fees.annual_inr), r: rupees(r.fees.annual_inr), win: cmp(l.fees.annual_inr, r.fees.annual_inr, false, 10) })
  const wl = l.fees.annual_inr === 0 ? 0 : l.fees.waiver_spend_inr, wr = r.fees.annual_inr === 0 ? 0 : r.fees.waiver_spend_inr
  rows.push({ label: 'Fee waived at', l: wl === 0 ? 'Free' : wl == null ? 'Never' : rupeesShort(wl), r: wr === 0 ? 'Free' : wr == null ? 'Never' : rupeesShort(wr), win: cmp(wl ?? Infinity, wr ?? Infinity, false) })
  rows.push({ label: 'Forex', l: pct(l.forex.markup_pct), r: pct(r.forex.markup_pct), win: cmp(l.forex.markup_pct, r.forex.markup_pct, false) })
  rows.push({ label: 'Red flags', l: String(l.flags.red.length), r: String(r.flags.red.length), win: cmp(l.flags.red.length, r.flags.red.length, false) })
  const al = canApply(l), ar = canApply(r)
  rows.push({ label: 'Can apply now', l: al ? 'Yes' : 'Paused', r: ar ? 'Yes' : 'Paused', win: al === ar ? 't' : al ? 'l' : 'r' })

  // verdict in plain words
  const L = shortName(l.name), R = shortName(r.name)
  const parts: string[] = []
  const spendWin = rows[0].win
  if (spendWin !== 't') {
    const [w, o] = spendWin === 'l' ? [L, R] : [R, L]
    parts.push(`${w} pays more on your spend.`)
    const restL = rows.slice(1).filter((x) => x.win === 'l').length, restR = rows.slice(1).filter((x) => x.win === 'r').length
    const otherWinsRest = spendWin === 'l' ? restR > restL : restL > restR
    if (otherWinsRest) parts.push(`${o} wins more of everything else.`)
  } else parts.push('Dead even on your spend.')
  const paused = [!al && L, !ar && R].filter(Boolean)
  if (paused.length === 2) parts.push('Heads up: neither is taking new applications.')
  else if (paused.length === 1) parts.push(`Heads up: ${paused[0]} has paused new applications.`)
  return { rows, verdict: parts.join(' ') }
}
