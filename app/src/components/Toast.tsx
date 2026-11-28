import { AnimatePresence, motion } from 'motion/react'
import { create } from 'zustand'

const useToast = create<{ msg: string | null; n: number }>(() => ({ msg: null, n: 0 }))
let timer: ReturnType<typeof setTimeout> | undefined

export function toast(msg: string) {
  useToast.setState((s) => ({ msg, n: s.n + 1 }))
  clearTimeout(timer)
  timer = setTimeout(() => useToast.setState({ msg: null }), 1800)
}

export function Toaster() {
  const { msg, n } = useToast()
  return (
    <AnimatePresence>
      {msg && (
        <motion.div key={n} className="toast" role="status"
          initial={{ y: 30, x: '-50%', opacity: 0, rotate: -4 }} animate={{ y: 0, x: '-50%', opacity: 1, rotate: -1 }}
          exit={{ y: 20, x: '-50%', opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }}>
          {msg}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
