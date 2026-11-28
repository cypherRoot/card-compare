import { AnimatePresence, motion } from 'motion/react'
import { useApp } from './lib/store'
import { BottomNav } from './components/BottomNav'
import { Toaster } from './components/Toast'
import { Home } from './screens/Home'
import { Spend } from './screens/Spend'
import { Results } from './screens/Results'
import { Detail } from './screens/Detail'
import { Compare } from './screens/Compare'
import { Saved } from './screens/Saved'

const SCREENS = { home: Home, spend: Spend, results: Results, detail: Detail, compare: Compare, saved: Saved }
const WITH_NAV = new Set(['home', 'results', 'compare', 'saved'])

export function App() {
  const screen = useApp((s) => s.screen)
  const cardId = useApp((s) => s.cardId)
  const dir = useApp((s) => s.dir)
  const View = SCREENS[screen]
  return (
    <div className="app">
      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.main
          key={`${screen}:${cardId ?? ''}`}
          custom={dir}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: d * 48 }),
            center: { opacity: 1, x: 0 },
            exit: (d: number) => ({ opacity: 0, x: d * -48 }),
          }}
          initial="enter" animate="center" exit="exit"
          transition={{ type: 'spring', stiffness: 420, damping: 40, opacity: { duration: 0.18 } }}
        >
          <View />
        </motion.main>
      </AnimatePresence>
      <AnimatePresence>
        {WITH_NAV.has(screen) && (
          <motion.div key="nav" initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            style={{ position: 'fixed', inset: 'auto 0 0 0', zIndex: 20, pointerEvents: 'none' }}>
            <div style={{ pointerEvents: 'auto' }}><BottomNav /></div>
          </motion.div>
        )}
      </AnimatePresence>
      <Toaster />
    </div>
  )
}
