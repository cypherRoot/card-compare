import { AnimatePresence, motion } from 'motion/react'
import { CARD_BY_ID } from '../lib/data'
import { useApp } from '../lib/store'
import { valueCard } from '../lib/rank'
import { rupees, shortName } from '../lib/format'
import { Arrow, Bookmark, Close } from '../components/Icons'
import { MiniCard } from '../components/MiniCard'
import { rise, stagger, tap } from './anim'

export function Saved() {
  const app = useApp()
  const cards = app.saved.map((id) => CARD_BY_ID.get(id)).filter((c) => !!c)
  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="topbar" variants={rise}>
        <div className="wordmark">card<span className="accent">/</span>compare</div>
      </motion.header>
      <motion.div style={{ padding: '20px 20px 0' }} variants={rise}>
        <div className="eyebrow">{cards.length} saved</div>
        <h1 className="h1 sm" style={{ marginTop: 6 }}>Your <span className="accent">stash</span></h1>
      </motion.div>

      {cards.length === 0 && (
        <motion.div variants={rise} className="panel dots" style={{ margin: '22px 20px 0', padding: 24, borderRadius: 28, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'flex-start' }}>
          <motion.div animate={{ rotate: [-8, 8, -8] }} transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
            style={{ width: 56, height: 56, borderRadius: 18, background: 'var(--acid)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Bookmark size={26} />
          </motion.div>
          <div className="h2">Nothing saved yet.</div>
          <p className="muted" style={{ margin: 0, lineHeight: 1.45 }}>Tap the bookmark on any card to keep it here, then line them up head to head.</p>
          <motion.button className="cta" onClick={() => app.go('results')} whileTap={{ scale: 0.97 }}>See my matches <span className="knob"><Arrow /></span></motion.button>
        </motion.div>
      )}

      <div style={{ padding: '22px 20px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <AnimatePresence mode="popLayout">
          {cards.map((c) => {
            const v = valueCard(c, app.spend)
            return (
              <motion.div key={c.id} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -80, rotate: -4 }} style={{ display: 'flex', gap: 8 }}>
                <motion.button className="row-card" onClick={() => app.go('detail', c.id)} whileTap={{ scale: 0.98 }}>
                  <MiniCard card={c} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortName(c.name)}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{c.bank_name}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="display" style={{ fontSize: 16 }}>{v ? rupees(v.yearly) : '—'}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>/year</div>
                  </div>
                </motion.button>
                <motion.button className="icon-btn" aria-label={`Remove ${c.name}`} onClick={() => app.toggleSaved(c.id)} style={{ alignSelf: 'center' }} {...tap}><Close /></motion.button>
              </motion.div>
            )
          })}
        </AnimatePresence>
        {cards.length >= 2 && (
          <motion.button className="btn primary" style={{ flex: 'none', height: 52, borderRadius: 16 }} onClick={() => { app.setPair([cards[0].id, cards[1].id]); app.go('compare') }} {...tap}>
            Compare my top two
          </motion.button>
        )}
      </div>
    </motion.div>
  )
}
