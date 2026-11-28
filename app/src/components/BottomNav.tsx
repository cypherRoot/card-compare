import { motion } from 'motion/react'
import { useApp, type Screen } from '../lib/store'
import { Bookmark, Home, Spark, Versus } from './Icons'

const ITEMS: { key: Screen; label: string; Icon: typeof Home }[] = [
  { key: 'home', label: 'Home', Icon: Home },
  { key: 'results', label: 'Matches', Icon: Spark },
  { key: 'compare', label: 'Compare', Icon: Versus },
  { key: 'saved', label: 'Saved', Icon: Bookmark },
]

export function BottomNav() {
  const screen = useApp((s) => s.screen)
  const go = useApp((s) => s.go)
  const saved = useApp((s) => s.saved.length)
  return (
    <nav className="nav" aria-label="Main">
      {ITEMS.map(({ key, label, Icon }) => {
        const on = screen === key
        return (
          <motion.button key={key} aria-current={on ? 'page' : undefined} onClick={() => go(key)} whileTap={{ scale: 0.88 }}>
            {on && <motion.span layoutId="nav-glow" className="glow" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
            <motion.span animate={on ? { y: [0, -4, 0] } : {}} transition={{ duration: 0.35 }} style={{ display: 'flex' }}>
              <Icon />
            </motion.span>
            {label}
            {key === 'saved' && saved > 0 && <span className="badge">{saved}</span>}
          </motion.button>
        )
      })}
    </nav>
  )
}
