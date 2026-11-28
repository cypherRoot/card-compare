import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { CardStage } from '../three/CardStage'
import { categoryLabel } from '../lib/data'
import { useApp } from '../lib/store'
import { rupees, shortName } from '../lib/format'
import { faceFor, pillsFor, ruleShort, useRanking } from '../lib/view'
import { Back, Bookmark, Pencil } from '../components/Icons'
import { CountUp } from '../components/CountUp'
import { MiniCard } from '../components/MiniCard'
import { toast } from '../components/Toast'
import { pop, rise, stagger, tap } from './anim'

export function Results() {
  const app = useApp()
  const { ranked, unpriced, top, total, active, earnOnTop } = useRanking()
  const [limit, setLimit] = useState(10)
  const hero = ranked[0]
  const rows = ranked.slice(1, limit)
  const topLabel = top ? (top === 'utilities' ? 'Bills' : categoryLabel(top)) : 'Spend'

  const compare = (id: string) => {
    const other = app.pair[0] && app.pair[0] !== id ? app.pair[0] : ranked.find((r) => r.card.id !== id)?.card.id ?? null
    app.setPair([id, other])
    app.go('compare')
  }
  const save = (id: string) => {
    const was = app.saved.includes(id)
    app.toggleSaved(id)
    toast(was ? 'Removed from saved' : 'Saved. Good taste.')
  }

  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="topbar" variants={rise}>
        <motion.button className="icon-btn" aria-label="Back" onClick={() => app.go('spend')} {...tap}><Back /></motion.button>
        <motion.button onClick={() => app.go('spend')} {...tap}
          style={{ height: 40, padding: '0 14px', borderRadius: 999, border: '1.5px solid var(--line)', background: 'var(--surface)', color: 'var(--bone)', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer', minWidth: 0 }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--acid)', flex: 'none' }} />
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {active > 1 ? `${topLabel} +${active - 1}` : topLabel} · {rupees(total)}/mo
          </span>
          <Pencil />
        </motion.button>
      </motion.header>

      <motion.div style={{ padding: '20px 20px 0' }} variants={rise}>
        <div className="eyebrow">{earnOnTop} cards pay back on {topLabel}</div>
        <h1 className="h1 sm" style={{ marginTop: 6 }}>Your top <span className="accent">matches</span></h1>
      </motion.div>

      <motion.div variants={rise} style={{ padding: '14px 20px 0' }}>
        <div className="chips scroll" role="group" aria-label="Sort and filter">
          <button className="chip sm light" aria-pressed={app.sort === 'value'} onClick={() => app.set({ sort: 'value' })}>Best value</button>
          <button className="chip sm light" aria-pressed={app.sort === 'fee'} onClick={() => app.set({ sort: 'fee' })}>Low fee</button>
          <button className="chip sm light" aria-pressed={app.sort === 'flags'} onClick={() => app.set({ sort: 'flags' })}>Fewest red flags</button>
          <button className="chip sm" aria-pressed={app.lifetimeFree} onClick={() => app.set({ lifetimeFree: !app.lifetimeFree })}>Lifetime free</button>
          <button className="chip sm" aria-pressed={app.canApplyOnly} onClick={() => app.set({ canApplyOnly: !app.canApplyOnly })}>Can apply now</button>
        </div>
      </motion.div>

      {!hero && (
        <motion.div variants={rise} className="panel" style={{ margin: '18px 20px 0', padding: 22 }}>
          <div className="h2">Nothing matches.</div>
          <p className="muted" style={{ margin: '8px 0 0', lineHeight: 1.45 }}>Loosen a filter or add some spend. We only rank cards whose rewards we can actually price.</p>
        </motion.div>
      )}

      {hero && (
        <motion.article variants={rise} key={hero.card.id} className="panel" style={{ margin: '18px 20px 0', borderRadius: 28, position: 'relative', overflow: 'hidden' }}>
          <div className="dots" style={{ height: 190, position: 'relative', backgroundColor: '#121216' }}>
            <CardStage label={`${hero.card.name}, in 3D`} style={{ position: 'absolute', inset: 0 }} camZ={6.6} shadowY={-1.2}
              cards={[{ face: faceFor(hero.card), rest: [16, 22, 5], float: true, scale: 1 }]} />
            <motion.div variants={pop} style={{ position: 'absolute', top: 14, left: 14, width: 52, height: 52, borderRadius: 26, background: 'var(--acid)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--display)', fontWeight: 900, fontSize: 20, rotate: -10, border: '2px solid var(--ink)' }}>#1</motion.div>
            <motion.button className="icon-btn" aria-label={app.saved.includes(hero.card.id) ? 'Unsave card' : 'Save card'} aria-pressed={app.saved.includes(hero.card.id)}
              onClick={() => save(hero.card.id)} whileTap={{ scale: 0.8 }}
              style={{ position: 'absolute', top: 14, right: 14, background: 'var(--ink)', color: app.saved.includes(hero.card.id) ? 'var(--acid)' : 'var(--bone)' }}>
              <Bookmark size={18} filled={app.saved.includes(hero.card.id)} />
            </motion.button>
          </div>
          <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>{hero.card.bank_name}</div>
              <h2 style={{ margin: '2px 0 0', fontSize: 20, fontWeight: 700, letterSpacing: -0.3 }}>{hero.card.name}</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: 0.5 }}>YOU GET BACK / YEAR</div>
                <CountUp value={hero.yearly} className="display" style={{ display: 'block', fontWeight: 900, fontSize: 40, letterSpacing: -1.5, color: 'var(--acid)', lineHeight: 1 }} />
              </div>
              <div style={{ textAlign: 'right', fontSize: 13, color: 'var(--muted)', lineHeight: 1.35 }}>
                {hero.card.fees.annual_inr ? <>{rupees(hero.net)} after<br />the {rupees(hero.card.fees.annual_inr)} fee</> : <>no yearly<br />fee to pay</>}
              </div>
            </div>
            <Pills r={hero} top={top} />
            <div style={{ display: 'flex', gap: 8 }}>
              <motion.button className="btn primary" onClick={() => app.go('detail', hero.card.id)} {...tap}>See the tea</motion.button>
              <motion.button className="btn outline" onClick={() => compare(hero.card.id)} {...tap}>+ Compare</motion.button>
            </div>
          </div>
        </motion.article>
      )}

      <div style={{ padding: '22px 20px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          {rows.map((r, i) => {
            const part = r.parts.find((p) => p.key === top) ?? r.parts[0]
            return (
              <motion.button key={r.card.id} layout className="row-card" onClick={() => app.go('detail', r.card.id)}
                initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 380, damping: 32, delay: Math.min(i, 8) * 0.04 }} whileTap={{ scale: 0.98 }}>
                <div className="display" style={{ fontSize: 14, color: 'var(--muted)', width: 24, textAlign: 'center' }}>{i + 2}</div>
                <MiniCard card={r.card} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortName(r.card.name)}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {part?.rule ? ruleShort(part.rule, false) : '—'}{r.card.fees.annual_inr != null ? ` · ${r.card.fees.annual_inr ? rupees(r.card.fees.annual_inr) + ' fee' : 'no fee'}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="display" style={{ fontSize: 16 }}>{rupees(r.yearly)}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>/year</div>
                </div>
              </motion.button>
            )
          })}
        </AnimatePresence>
        {ranked.length > limit && (
          <motion.button className="btn dashed" style={{ flex: 'none' }} onClick={() => setLimit((l) => l + 10)} {...tap}>
            Show {Math.min(10, ranked.length - limit)} more
          </motion.button>
        )}
        <p style={{ margin: '6px 4px 0', fontSize: 12, lineHeight: 1.45, color: 'var(--muted)' }}>
          Assumes {rupees(total)} a month across {active} {active === 1 ? 'category' : 'categories'}, all on each card's partner app where it has one. Caps applied. {app.sort === 'value' ? "Ranked by what you keep after the yearly fee; cards that cost more than they pay back are left out." : 'Big number is before fees.'}
          {unpriced.length > 0 && ` ${unpriced.length} more cards don't state their rewards clearly, so we can't price them yet.`}
        </p>
      </div>
    </motion.div>
  )
}

function Pills({ r, top }: { r: NonNullable<ReturnType<typeof useRanking>['ranked'][number]>; top: string | null }) {
  const { good, bad } = pillsFor(r, top)
  return (
    <motion.div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} variants={stagger}>
      {good && <motion.span variants={pop} className="pill good">{good}</motion.span>}
      {bad.map((b) => <motion.span key={b} variants={pop} className="pill bad">{b}</motion.span>)}
    </motion.div>
  )
}
