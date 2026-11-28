import { animate, useMotionValue, useTransform, motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { rupees } from '../lib/format'

/** Animated number, formatted as ₹ by default. */
export function CountUp({ value, format = rupees, duration = 0.9, className, style }: {
  value: number; format?: (n: number) => string; duration?: number; className?: string; style?: React.CSSProperties
}) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(reduce ? value : 0)
  const text = useTransform(mv, (v) => format(v))
  useEffect(() => {
    if (reduce) { mv.set(value); return }
    const c = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] })
    return () => c.stop()
  }, [value, duration, reduce, mv])
  return <motion.span className={className} style={style}>{text}</motion.span>
}
