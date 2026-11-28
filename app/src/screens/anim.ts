import type { Variants } from 'motion/react'

export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
}
export const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 320, damping: 30 } },
}
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.4, rotate: -20 },
  show: { opacity: 1, scale: 1, rotate: 0, transition: { type: 'spring', stiffness: 420, damping: 16 } },
}
export const tap = { whileTap: { scale: 0.96 } }
