import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { CardStage } from '../three/CardStage'
import { canApply, CARD_BY_ID, categoryLabel, type Card } from '../lib/data'
import { useApp } from '../lib/store'
import { bestRule, valueCard } from '../lib/rank'
import { pct, rupees, rupeesShort, shortName } from '../lib/format'
import { lookFor } from '../lib/cardStyle'
import { faceFor, useRanking } from '../lib/view'
import { Back, Swap } from '../components/Icons'
import { CountUp } from '../components/CountUp'
import { MiniCard } from '../components/MiniCard'
import { Sheet } from '../components/Sheet'
import { toast } from '../components/Toast'
import { pop, rise, stagger, tap } from './anim'

type Win = 'l' | 'r' | 't'
interface Row { label: string; l: string; r: string; win: Win }

const cmp = (a: number | null, b: number | null, higher: boolean, tieWithin = 0): Win => {
  if (a == null && b == null) return 't'
  if (a == null) return 'r'
  if (b == null) return 'l'
  if (Math.abs(a - b) <= tieWithin) return 't'
  return (a > b) === higher ? 'l' : 'r'
}

export function Compare() {
  const app = useApp()
  const { ranked, top } = useRanking()
  const [picking, setPicking] = useState<0 | 1 | null>(null)
  const ids = ranked.map((r) => r.card.id)
  const l = (app.pair[0] && CARD_BY_ID.get(app.pair[0])) || CARD_BY_ID.get(ids[0] ?? '')
  const r = (app.pair[1] && app.pair[1] !== l?.id && CARD_BY_ID.get(app.pair[1])) || CARD_BY_ID.get(ids.find((x) => x !== l?.id) ?? '')

  const data = useMemo(() => (l && r ? duel(l, r, app.spend, top) : null), [l, r, app.spend, top])
  if (!l || !r || !data) return null
  // each side's colour is its card colour, unless that colour would read as plain text or as the other side
  const NEUTRAL = ['#17171C', '#24242B', '#F4F2EC', '#D4FF3A']
  const lc = NEUTRAL.includes(lookFor(l).bg) ? '#FF8A3D' : lookFor(l).bg
  const rc0 = lookFor(r).bg
  const rc = rc0 === lc || NEUTRAL.includes(rc0) ? (lc === '#5CE1FF' ? '#A98BFF' : '#5CE1FF') : rc0
  const wins = { l: data.rows.filter((x) => x.win === 'l').length, r: data.rows.filter((x) => x.win === 'r').length, t: data.rows.filter((x) => x.win === 't').length }

  const swap = () => app.setPair([r.id, l.id])
  const share = async () => {
    const text = `${shortName(l.name)} vs ${shortName(r.name)}: ${data.verdict} — via card/compare`
    try {
      if (navigator.share) await navigator.share({ title: 'Card duel', text })
      else { await navigator.clipboard.writeText(text); toast('Duel copied') }
    } catch { /* cancelled */ }
  }
  const options = [...new Set([...app.saved, ...ids.slice(0, 20)])].map((id) => CARD_BY_ID.get(id)!).filter(Boolean)

  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="topbar" variants={rise}>
        <motion.button className="icon-btn" aria-label="Back" onClick={app.back} {...tap}><Back /></motion.button>
        <div className="display" style={{ fontSize: 16 }}>Head to head</div>
        <motion.button className="icon-btn" aria-label="Swap cards" onClick={swap} whileTap={{ rotate: 180, scale: 0.9 }}><Swap /></motion.button>
      </motion.header>

      <section aria-label="3D card duel" className="dots" style={{ position: 'relative', height: 250, marginTop: 10, backgroundColor: 'transparent' }}>
        <CardStage label={`${l.name} versus ${r.name}, in 3D`} style={{ position: 'absolute', inset: 0 }} camZ={8} shadowY={-1.25}
          cards={[
            { face: faceFor(l), rest: [6, 32, -8], position: [-1.62, 0.3, 0], scale: 0.66, enterFrom: [-4, 0, 0], float: true },
            { face: faceFor(r), rest: [6, -32, 8], position: [1.62, 0.3, 0], scale: 0.66, enterFrom: [4, 0, 0], float: true, delay: 0.08 },
          ]} />
        <motion.div initial={{ scale: 0, rotate: -120 }} animate={{ scale: [0, 1.35, 1], rotate: -12 }} transition={{ delay: 0.55, duration: 0.5, ease: 'backOut' }}
          style={{ position: 'absolute', left: 'calc(50% - 35px)', top: 62, width: 70, height: 70, borderRadius: 35, background: 'var(--acid)', color: 'var(--ink)', border: '3px solid var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--display)', fontWeight: 900, fontSize: 22, zIndex: 2, pointerEvents: 'none' }}>VS</motion.div>
        <div style={{ position: 'absolute', left: 20, right: 20, bottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', pointerEvents: 'none' }}>
          <div>
            <CountUp value={wins.l} format={(n) => String(Math.round(n))} className="display" style={{ display: 'block', fontWeight: 900, fontSize: 44, lineHeight: 1, color: lc }} />
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>rows won</div>
          </div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', paddingBottom: 6 }}>{wins.t} TIE{wins.t === 1 ? '' : 'S'}</div>
          <div style={{ textAlign: 'right' }}>
            <CountUp value={wins.r} format={(n) => String(Math.round(n))} className="display" style={{ display: 'block', fontWeight: 900, fontSize: 44, lineHeight: 1, color: rc }} />
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>rows won</div>
          </div>
        </div>
      </section>

      <motion.div key={data.verdict} initial={{ opacity: 0, scale: 0.9, rotate: 2 }} animate={{ opacity: 1, scale: 1, rotate: -1 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.75 }}
        style={{ margin: '8px 20px 0', padding: 16, borderRadius: 20, background: 'var(--acid)', color: 'var(--ink)' }}>
        <div className="mono" style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>THE VERDICT</div>
        <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.35, marginTop: 4 }}>{data.verdict}</div>
      </motion.div>

      <motion.div role="table" aria-label="Card comparison" variants={stagger} style={{ margin: '20px 20px 0', borderRadius: 22, border: '1.5px solid var(--line)', overflow: 'hidden' }}>
        <div role="row" className="mono" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 96px minmax(0,1fr)', gap: 6, background: 'var(--surface)', padding: '12px 14px', fontSize: 11, color: 'var(--muted)' }}>
          <button role="columnheader" onClick={() => setPicking(0)} style={{ all: 'unset', cursor: 'pointer', color: lc, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortName(l.name)} ▾</button>
          <span role="columnheader" />
          <button role="columnheader" onClick={() => setPicking(1)} style={{ all: 'unset', cursor: 'pointer', color: rc, textAlign: 'right', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>▾ {shortName(r.name)}</button>
        </div>
        {data.rows.map((row, i) => (
          <motion.div role="row" key={row.label} variants={rise} transition={{ delay: 0.8 + i * 0.05 }}
            style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 96px minmax(0,1fr)', alignItems: 'center', gap: 6, padding: '12px 14px', borderTop: '1.5px solid var(--line)' }}>
            <motion.span role="cell" className="display" layout style={{ fontSize: 15, color: row.win === 'l' ? lc : row.win === 'r' ? 'var(--dim)' : 'var(--bone)' }}>{row.l}</motion.span>
            <span role="rowheader" style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center', lineHeight: 1.25 }}>{row.label}</span>
            <motion.span role="cell" className="display" layout style={{ fontSize: 15, textAlign: 'right', color: row.win === 'r' ? rc : row.win === 'l' ? 'var(--dim)' : 'var(--bone)' }}>{row.r}</motion.span>
          </motion.div>
        ))}
      </motion.div>

      <motion.div variants={rise} style={{ padding: '20px 20px 0', display: 'flex', gap: 10 }}>
        <motion.button className="btn dashed" style={{ height: 52, borderRadius: 16, fontSize: 14 }} onClick={() => setPicking(1)} {...tap}>+ Pick another card</motion.button>
        <motion.button className="btn bone" style={{ height: 52, borderRadius: 16, fontSize: 14 }} onClick={share} {...tap}>Share this duel</motion.button>
      </motion.div>

      <Sheet open={picking != null} onClose={() => setPicking(null)} title={picking === 0 ? 'Swap the left card' : 'Swap the right card'}>
        <motion.div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} variants={stagger} initial="hidden" animate="show">
          {options.filter((c) => c.id !== l.id && c.id !== r.id).map((c) => (
            <motion.button key={c.id} variants={pop} className="row-card" onClick={() => { app.setPair(picking === 0 ? [c.id, r.id] : [l.id, c.id]); setPicking(null) }}>
              <MiniCard card={c} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortName(c.name)}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>{c.bank_name}{app.saved.includes(c.id) ? ' · saved' : ''}</div>
              </div>
            </motion.button>
          ))}
        </motion.div>
      </Sheet>
    </motion.div>
  )
}

function duel(l: Card, r: Card, spend: Record<string, number>, top: string | null) {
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
