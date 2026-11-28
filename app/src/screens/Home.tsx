import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { CardStage } from '../three/CardStage'
import { CATEGORIES, categoryLabel, CARDS, DATA, matchCategory, canApply } from '../lib/data'
import { useApp } from '../lib/store'
import { bestRule } from '../lib/rank'
import { pct, rupees, shortMerchant } from '../lib/format'
import { bankCount, MYSTERY_FACE } from '../lib/view'
import { Arrow, Bookmark, Search, Spin } from '../components/Icons'
import { Sheet } from '../components/Sheet'
import { rise, stagger, tap } from './anim'

const FEATURED = ['food_delivery', 'online_shopping', 'fuel', 'travel', 'utilities', 'upi']
const chipLabel = (k: string) => (k === 'utilities' ? 'Bills' : categoryLabel(k))

/** Sticker copy for a category: best rate and cheapest fee among cards that reward it. */
function stickersFor(key: string) {
  let best: { v: number; text: string } | null = null
  let cheapest = Infinity
  for (const c of CARDS) {
    if (!canApply(c)) continue
    const r = bestRule(c, key)
    if (!r || r.category !== key || r.value_pct == null) continue
    const where = shortMerchant(r.merchants) ?? categoryLabel(key).toLowerCase()
    if (!best || r.value_pct > best.v) best = { v: r.value_pct, text: `${pct(r.value_pct)} on ${where}` }
    if (c.fees.annual_inr != null) cheapest = Math.min(cheapest, c.fees.annual_inr)
  }
  return {
    a: best?.text ?? `${categoryLabel(key)} rewards`,
    b: cheapest === 0 ? '₹0 yearly fee' : cheapest < Infinity ? `from ${rupees(cheapest)}/yr` : 'fees vary',
  }
}

export function Home() {
  const { focus, setFocus, go } = useApp()
  const [q, setQ] = useState('')
  const [spins, setSpins] = useState(0)
  const [more, setMore] = useState(false)
  const stickers = useMemo(() => stickersFor(focus), [focus])
  const chips = FEATURED.includes(focus) ? FEATURED : [focus, ...FEATURED.slice(0, 5)]

  const pick = (k: string) => { if (k !== focus) { setFocus(k); setSpins((s) => s + 1) } }
  const onSearch = (v: string) => { setQ(v); const k = matchCategory(v); if (k) pick(k) }
  const find = () => { setSpins((s) => s + 2); setTimeout(() => go('spend'), 380) }

  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="topbar" variants={rise}>
        <div className="wordmark">card<span className="accent">/</span>compare</div>
        <motion.button className="icon-btn" aria-label="Saved cards" onClick={() => go('saved')} {...tap}>
          <Bookmark size={18} />
        </motion.button>
      </motion.header>

      <motion.div style={{ padding: '18px 20px 0' }} variants={rise}>
        <h1 className="h1">Which card<br />actually <motion.span className="highlight"
          initial={{ rotate: 6, scale: 0.6 }} animate={{ rotate: -2, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.25 }}>pays you</motion.span><br />back?</h1>
      </motion.div>

      <motion.section aria-label="3D card stage" variants={rise} style={{ position: 'relative', height: 270, marginTop: 6 }}>
        <div className="ring" aria-hidden="true" style={{ position: 'absolute', width: 250, height: 250, borderRadius: '50%', border: '1.5px dashed var(--line)', left: 'calc(50% - 125px)', top: 10 }} />
        <CardStage
          label="Your card, in 3D. Drag to spin."
          style={{ position: 'absolute', inset: 0 }}
          camZ={6.6} shadowY={-1.35}
          cards={[{ face: MYSTERY_FACE, rest: [14, -24, -7], position: [0.15, 0.12, 0], spins, float: true, holo: 0.45 }]}
          onFlick={() => setSpins((s) => s + 1)}
        />
        <AnimatePresence mode="popLayout">
          <motion.div key={`a-${focus}`} className="sticker bob" style={{ top: 18, right: 18, background: 'var(--acid)', ['--r' as string]: '8deg' }}
            initial={{ scale: 0, rotate: 40 }} animate={{ scale: 1, rotate: 8 }} exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.15 }}>{stickers.a}</motion.div>
          <motion.div key={`b-${focus}`} className="sticker bob" style={{ bottom: 44, left: 16, background: 'var(--bone)', ['--r' as string]: '-9deg', animationDelay: '-1.4s' }}
            initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: -9 }} exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.25 }}>{stickers.b}</motion.div>
        </AnimatePresence>
        <div className="mono" style={{ position: 'absolute', bottom: 6, right: 20, fontSize: 11, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6, pointerEvents: 'none' }}>
          <Spin /> drag to spin · three.js
        </div>
      </motion.section>

      <div style={{ padding: '10px 20px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <motion.form variants={rise} onSubmit={(e) => { e.preventDefault(); find() }}>
          <label htmlFor="q" className="sr-only">Search where you spend</label>
          <div className="search">
            <Search color="#A3A1AD" />
            <input id="q" type="search" autoComplete="off" placeholder="swiggy, petrol, flights, rent…" value={q} onChange={(e) => onSearch(e.target.value)} />
          </div>
        </motion.form>

        <motion.div className="chips" variants={rise} role="group" aria-label="Where do you spend most?">
          {chips.map((k) => (
            <motion.button key={k} layout className="chip" aria-pressed={focus === k} onClick={() => pick(k)} {...tap}>{chipLabel(k)}</motion.button>
          ))}
          <motion.button layout className="chip ghost" onClick={() => setMore(true)} {...tap}>+{CATEGORIES.length - 6} more</motion.button>
        </motion.div>

        <motion.button variants={rise} className="cta" onClick={find} whileTap={{ scale: 0.97, x: 2, y: 2, boxShadow: '2px 2px 0 #A98BFF' }}>
          Find my card
          <motion.span className="knob" whileHover={{ x: 4 }}><Arrow /></motion.span>
        </motion.button>

        <motion.div variants={rise} className="mono" style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center', letterSpacing: 0.3 }}>
          {DATA.cards.length} cards · {bankCount} banks · every number has a receipt
        </motion.div>
      </div>

      <Sheet open={more} onClose={() => setMore(false)} title="Where does your money go?">
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c.key} className="chip" aria-pressed={focus === c.key} onClick={() => { pick(c.key); setMore(false) }}>{chipLabel(c.key)}</button>
          ))}
        </div>
      </Sheet>
    </motion.div>
  )
}
