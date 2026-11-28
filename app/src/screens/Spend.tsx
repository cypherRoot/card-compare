import { motion } from 'motion/react'
import { useState } from 'react'
import { CATEGORIES, categoryLabel } from '../lib/data'
import { useApp } from '../lib/store'
import { topCategory } from '../lib/rank'
import { rupees } from '../lib/format'
import { Arrow, Back, Plus } from '../components/Icons'
import { CountUp } from '../components/CountUp'
import { Sheet } from '../components/Sheet'
import { rise, stagger, tap } from './anim'

const MAX = 20000
const label = (k: string) => (k === 'utilities' ? 'Bills' : categoryLabel(k))

export function Spend() {
  const { spend, tiles, setSpend, addTile, go, back } = useApp()
  const [adding, setAdding] = useState(false)
  const top = topCategory(spend)
  const total = Object.values(spend).reduce((a, b) => a + b, 0)
  const rest = CATEGORIES.filter((c) => !tiles.includes(c.key))

  return (
    <motion.div className="screen no-nav" variants={stagger} initial="hidden" animate="show">
      <motion.header className="topbar" variants={rise}>
        <motion.button className="icon-btn" aria-label="Back" onClick={back} {...tap}><Back /></motion.button>
        <div style={{ display: 'flex', gap: 6 }} role="img" aria-label="Step 2 of 3">
          {[1, 1, 0].map((on, i) => (
            <motion.div key={i} style={{ height: 6, borderRadius: 3, background: on ? 'var(--acid)' : 'var(--line)' }}
              initial={{ width: 6 }} animate={{ width: 22 }} transition={{ delay: 0.1 + i * 0.08 }} />
          ))}
        </div>
        <button className="text-btn" onClick={() => go('results')}>Skip</button>
      </motion.header>

      <motion.div style={{ padding: '18px 20px 0' }} variants={rise}>
        <h1 className="h1 sm">What's your<br />monthly <span className="accent">damage?</span></h1>
        <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.4, color: 'var(--muted)' }}>Rough numbers are fine. We only use them to do the maths.</p>
      </motion.div>

      <motion.div className="tiles" style={{ padding: '18px 20px 0' }} variants={stagger}>
        {tiles.map((k) => {
          const v = spend[k] ?? 0
          const cls = k === top ? 'tile top' : v > 0 ? 'tile on' : 'tile'
          return (
            <motion.div key={k} className={cls} variants={rise} layout
              animate={k === top ? { rotate: [0, -1.5, 1, 0] } : { rotate: 0 }} transition={{ duration: 0.4 }}>
              <label htmlFor={`s-${k}`}>{label(k)}</label>
              <div className="amt">{rupees(v)}</div>
              <input id={`s-${k}`} className="range" type="range" min={0} max={MAX} step={500} value={v}
                style={{ ['--fill' as string]: `${(v / MAX) * 100}%`, ['--c' as string]: k === top ? 'var(--ink)' : v > 0 ? 'var(--ultra)' : 'var(--muted)' }}
                onChange={(e) => setSpend(k, Number(e.target.value))}
                aria-valuetext={`${rupees(v)} a month`} />
              {k === top && (
                <motion.div layoutId="top-tag" className="tag" style={{ rotate: 6 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }}>TOP SPEND</motion.div>
              )}
            </motion.div>
          )
        })}
        {rest.length > 0 && (
          <motion.button variants={rise} layout onClick={() => setAdding(true)} {...tap}
            style={{ borderRadius: 20, background: 'transparent', border: '1.5px dashed var(--line)', padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 4, color: 'var(--bone)', cursor: 'pointer', textAlign: 'left', minHeight: 104 }}>
            <Plus />
            <span style={{ fontSize: 14, fontWeight: 700 }}>Add category</span>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>{rest.slice(0, 3).map((c) => c.label.toLowerCase()).join(', ')}…</span>
          </motion.button>
        )}
      </motion.div>

      <motion.div className="dock" initial={{ y: 120, x: '-50%' }} animate={{ y: 0, x: '-50%' }} transition={{ type: 'spring', stiffness: 260, damping: 30, delay: 0.2 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="eyebrow">You spend / month</span>
          <CountUp value={total} duration={0.4} className="display" style={{ fontSize: 22 }} />
        </div>
        <motion.button className="cta" disabled={total === 0} style={{ opacity: total === 0 ? 0.5 : 1 }} onClick={() => go('results')}
          whileTap={{ scale: 0.97, x: 2, y: 2, boxShadow: '2px 2px 0 #A98BFF' }}>
          Show my matches
          <span className="knob"><Arrow /></span>
        </motion.button>
      </motion.div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a category">
        <div className="chips">
          {rest.map((c) => (
            <button key={c.key} className="chip" onClick={() => { addTile(c.key); setAdding(false) }}>{label(c.key)}</button>
          ))}
        </div>
      </Sheet>
    </motion.div>
  )
}
