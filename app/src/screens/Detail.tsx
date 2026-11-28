import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { CardStage } from '../three/CardStage'
import { CARD_BY_ID, categoryLabel, isInviteOnly, isPaused, type Card, type Flag } from '../lib/data'
import { useApp } from '../lib/store'
import { lookFor, heroWord } from '../lib/cardStyle'
import { pct, rupees } from '../lib/format'
import { faceFor, receiptFor, ruleWhere, useRanking, useValue } from '../lib/view'
import { Back, Bookmark, Check, External, Info, Share, Warn } from '../components/Icons'
import { toast } from '../components/Toast'
import { rise, stagger, tap } from './anim'

const SEV: Record<string, { label: string; chip: string }> = {
  high: { label: 'HIGH', chip: '#FF8A3D' },
  medium: { label: 'MED', chip: '#FF8A3D' },
  low: { label: 'LOW', chip: '#A3A1AD' },
}
const BANNER = new Set(['not_available', 'invite_only'])

export function Detail() {
  const app = useApp()
  const { ranked } = useRanking()
  const card = (app.cardId && CARD_BY_ID.get(app.cardId)) || ranked[0]?.card
  if (!card) return null
  return <DetailBody key={card.id} card={card} />
}

function DetailBody({ card }: { card: Card }) {
  const app = useApp()
  const value = useValue(card)
  const look = lookFor(card)
  const [flipped, setFlipped] = useState(false)
  const [spins, setSpins] = useState(0)
  const saved = app.saved.includes(card.id)
  const word = heroWord(card)
  const rw = card.rewards
  const earn = [...(rw?.earn ?? [])].sort((a, b) => (b.value_pct ?? 0) - (a.value_pct ?? 0))
  const best = earn[0]
  const reds = card.flags.red.filter((f) => !BANNER.has(f.type))
  const banner = isPaused(card) ? 'The bank has stopped new applications for now.' : isInviteOnly(card) ? 'You can only get this card by invitation.' : null
  const fees = card.fees

  const share = async () => {
    const text = `${card.name}: ${value ? `${rupees(value.yearly)}/yr back on my spend` : 'check it out'} — via card/compare`
    try {
      if (navigator.share) await navigator.share({ title: card.name, text, url: card.url })
      else { await navigator.clipboard.writeText(`${text} ${card.url}`); toast('Copied to clipboard') }
    } catch { /* user cancelled */ }
  }
  const compare = () => {
    const other = app.pair.find((p) => p && p !== card.id) ?? null
    app.setPair([card.id, other])
    app.go('compare')
  }

  return (
    <motion.div className="screen no-nav" variants={stagger} initial="hidden" animate="show">
      <motion.section aria-label="3D card stage" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }}
        transition={{ duration: 0.55, ease: [0.7, 0, 0.2, 1] }}
        style={{ position: 'relative', height: 380, background: look.bg, overflow: 'hidden' }}>
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 40, fontFamily: 'var(--display)', fontWeight: 900, fontSize: 92, lineHeight: 0.9, color: look.ink, opacity: 0.1, letterSpacing: -4, whiteSpace: 'nowrap' }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`marquee${i % 2 ? ' rev' : ''}`}>
              {Array.from({ length: 6 }, (_, j) => <span key={j} style={{ paddingRight: 24 }}>{word}</span>)}
            </div>
          ))}
        </div>
        <CardStage label={`${card.name}, in 3D. Drag to spin, or use Flip and Spin.`} style={{ position: 'absolute', inset: 0 }}
          camZ={7.6} shadowY={-1.45}
          cards={[{ face: faceFor(card), rest: [18, -28, -8], position: [0, -0.1, 0], flipped, spins, float: true, scale: 0.94, holo: look.bg === '#17171C' || look.bg === '#24242B' ? 0.55 : 0.35, delay: 0.2 }]}
          onFlick={() => setSpins((s) => s + 1)} />
        <header style={{ position: 'absolute', top: 20, left: 20, right: 20, display: 'flex', justifyContent: 'space-between', zIndex: 2 }}>
          <motion.button className="icon-btn solid" aria-label="Back" onClick={app.back} {...tap}><Back /></motion.button>
          <div style={{ display: 'flex', gap: 8 }}>
            <motion.button className="icon-btn solid" aria-label="Share" onClick={share} {...tap}><Share /></motion.button>
            <motion.button className="icon-btn solid" aria-label={saved ? 'Unsave card' : 'Save card'} aria-pressed={saved}
              onClick={() => { app.toggleSaved(card.id); toast(saved ? 'Removed from saved' : 'Saved. Good taste.') }}
              whileTap={{ scale: 0.75 }} style={{ color: saved ? 'var(--acid)' : 'var(--bone)' }}>
              <motion.span key={String(saved)} initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 12 }} style={{ display: 'flex' }}>
                <Bookmark size={18} filled={saved} />
              </motion.span>
            </motion.button>
          </div>
        </header>
        <div style={{ position: 'absolute', bottom: 16, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 8, zIndex: 2 }}>
          <motion.button className="mono" onClick={() => setFlipped((f) => !f)} aria-pressed={flipped} {...tap}
            style={{ height: 34, padding: '0 14px', borderRadius: 999, border: 0, background: 'var(--ink)', color: 'var(--bone)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>FLIP</motion.button>
          <motion.button className="mono" onClick={() => setSpins((s) => s + 1)} {...tap}
            style={{ height: 34, padding: '0 14px', borderRadius: 999, border: `2px solid ${look.ink}`, background: 'transparent', color: look.ink, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>SPIN 360</motion.button>
        </div>
      </motion.section>

      <motion.div style={{ padding: '20px 20px 0' }} variants={rise}>
        <div style={{ fontSize: 13, color: 'var(--muted)' }}>
          {[card.bank_name, card.networks.join(' / ') || null, rw ? rw.currency.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()) : null].filter(Boolean).join(' · ')}
        </div>
        <h1 className="display" style={{ margin: '6px 0 0', fontSize: 24, lineHeight: 1.15, letterSpacing: -0.8 }}>{card.name}</h1>
        {banner && (
          <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: [0, -6, 5, -3, 0] }} transition={{ delay: 0.5, duration: 0.5 }}
            style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 16, background: 'rgba(255,138,61,0.12)', border: '1.5px solid rgba(255,138,61,0.5)', color: 'var(--flare)', fontSize: 14, fontWeight: 700 }}>
            <Info style={{ flexShrink: 0 }} /> {banner}
          </motion.div>
        )}
      </motion.div>

      <motion.div variants={stagger} style={{ padding: '16px 20px 0', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <motion.div variants={rise} className="stat hot" whileHover={{ rotate: -1.5, scale: 1.02 }}>
          <div className="k">ON YOUR SPEND</div>
          <div className="v">{value ? rupees(value.yearly) : '—'}</div>
          <div className="s">{value ? 'back per year' : 'rewards not stated'}</div>
        </motion.div>
        <motion.div variants={rise} className="stat">
          <div className="k">YEARLY FEE</div>
          <div className="v">{fees.annual_inr == null ? '—' : rupees(fees.annual_inr)}</div>
          <div className="s">{fees.annual_inr == null ? 'not stated' : fees.annual_inr === 0 ? 'free, forever' : fees.joining_inr === fees.annual_inr ? '+ GST, joining same' : `joining ${rupees(fees.joining_inr)}`}</div>
        </motion.div>
        <motion.div variants={rise} className="stat">
          <div className="k">BEST RATE</div>
          <div className="v">{best ? pct(best.value_pct) : '—'}</div>
          <div className="s" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{best ? (best.category === 'base' ? 'on everything' : `on ${ruleWhere(best).split(/,| and /)[0]}`) : 'not stated'}</div>
        </motion.div>
        <motion.div variants={rise} className="stat">
          <div className="k">FOREX</div>
          <div className="v">{pct(card.forex.markup_pct)}</div>
          <div className="s">{card.forex.markup_pct == null ? 'not stated' : 'extra abroad'}</div>
        </motion.div>
      </motion.div>

      {earn.length > 0 && (
        <Section title="What you earn" aside={rw?.currency === 'cashback' ? 'CASHBACK · ₹1 = ₹1' : rw?.point_value_inr ? `1 POINT = ₹${rw.point_value_inr}` : undefined}>
          {earn.map((e, i) => (
            <motion.div key={i} variants={rise} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--surface)', border: '1.5px solid var(--line)' }}>
              <div className="display" style={{ width: 62, fontWeight: 900, fontSize: 20, color: i === 0 ? 'var(--acid)' : i === 1 ? 'var(--ultra)' : 'var(--bone)', flex: 'none' }}>{pct(e.value_pct)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{categoryLabel(e.category)}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{ruleWhere(e)}</div>
              </div>
              {e.cap_inr_month != null && <div className="mono" style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'right', flex: 'none' }}>max {rupees(e.cap_inr_month)}/mo</div>}
            </motion.div>
          ))}
        </Section>
      )}

      <Section title="The good">
        {card.flags.green.length === 0 && <motion.p variants={rise} className="muted" style={{ margin: 0, fontSize: 14 }}>Nothing stood out. That's a flag in itself.</motion.p>}
        {card.flags.green.map((f, i) => (
          <motion.div key={i} variants={rise} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: 14, borderRadius: 16, background: 'rgba(212,255,58,0.08)', border: '1.5px solid rgba(212,255,58,0.35)' }}>
            <Check color="#D4FF3A" style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>{f.say}</div>
          </motion.div>
        ))}
      </Section>

      <Section title="The catch" aside={<span style={{ color: 'var(--flare)' }}>{card.flags.red.length} RED FLAG{card.flags.red.length === 1 ? '' : 'S'}</span>}>
        {reds.length === 0 && <motion.p variants={rise} className="muted" style={{ margin: 0, fontSize: 14 }}>No red flags found on this card.</motion.p>}
        {reds.map((f, i) => <RedFlag key={i} card={card} f={f} />)}
      </Section>

      <motion.div variants={rise} style={{ padding: '20px 20px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <a href={card.url} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          Read the full terms on the bank's page <External />
        </a>
        {card.data_quality.sources.includes('cardadvisor') && (
          <span style={{ fontSize: 11, color: 'var(--dim)' }}>Reward rates from CardAdvisor (CC BY 4.0).</span>
        )}
      </motion.div>

      <motion.div className="dock row" initial={{ y: 120, x: '-50%' }} animate={{ y: 0, x: '-50%' }} transition={{ type: 'spring', stiffness: 260, damping: 30, delay: 0.35 }}>
        <motion.button className="btn outline-bone" onClick={compare} {...tap}>Compare</motion.button>
        <motion.button className="cta center" style={{ flex: 1.4 }} onClick={() => app.go('results')} whileTap={{ scale: 0.97, x: 2, y: 2, boxShadow: '2px 2px 0 #A98BFF' }}>See alternatives</motion.button>
      </motion.div>
    </motion.div>
  )
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <motion.section variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }} style={{ padding: '26px 20px 0' }}>
      <motion.div variants={rise} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h2 className="h2">{title}</h2>
        {aside && <span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>{aside}</span>}
      </motion.div>
      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </motion.section>
  )
}

function RedFlag({ card, f }: { card: Card; f: Flag }) {
  const [open, setOpen] = useState(false)
  const sev = SEV[f.severity ?? 'low'] ?? SEV.low
  const rc = receiptFor(card, f)
  return (
    <motion.div variants={rise} layout style={{ padding: 14, borderRadius: 16, background: 'var(--surface)', border: '1.5px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <Warn color="#FF8A3D" style={{ flexShrink: 0, marginTop: 1 }} />
        <div style={{ flex: 1, fontSize: 15, fontWeight: 500, lineHeight: 1.35 }}>{f.say}</div>
        <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--ink)', background: sev.chip, padding: '3px 7px', borderRadius: 6, flexShrink: 0 }}>{sev.label}</span>
      </div>
      <motion.button layout="position" className="mono" aria-expanded={open} onClick={() => setOpen((o) => !o)} {...tap}
        style={{ alignSelf: 'flex-start', height: 32, padding: '0 12px', borderRadius: 999, border: `1.5px dashed ${open ? 'var(--acid)' : 'var(--line)'}`, background: 'transparent', color: open ? 'var(--acid)' : 'var(--muted)', fontSize: 11, cursor: 'pointer' }}>
        {open ? 'hide receipt' : 'show receipt'}
      </motion.button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0, rotate: -1 }} animate={{ height: 'auto', opacity: 1, rotate: 0 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
            <div style={{ background: 'var(--bone)', color: 'var(--ink)', borderRadius: 12, padding: '12px 14px', fontSize: 13, lineHeight: 1.45, backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 22px, rgba(11,11,14,0.06) 22px 23px)' }}>
              {rc.text ? <div className="mono" style={{ fontSize: 12 }}>“{rc.text}”</div> : <div>We worked this out from the card's data.</div>}
              <a href={rc.url} target="_blank" rel="noreferrer" style={{ color: 'var(--ink)', fontWeight: 700, fontSize: 12, marginTop: 8, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                Source: {rc.source} <External />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

