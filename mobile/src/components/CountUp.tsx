import { useEffect, useRef, useState } from 'react'
import { Text, type StyleProp, type TextStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { rupees } from '../lib/format'

const ease = (t: number) => 1 - Math.pow(1 - t, 4)

/** Animated number, formatted as ₹ by default. */
export function CountUp({ value, format = rupees, duration = 0.9, style }: {
  value: number; format?: (n: number) => string; duration?: number; style?: StyleProp<TextStyle>
}) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(reduce ? value : 0)
  const from = useRef(reduce ? value : 0)
  useEffect(() => {
    if (reduce) { setShown(value); from.current = value; return }
    const start = Date.now(), a = from.current
    let id = 0
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / (duration * 1000))
      const v = a + (value - a) * ease(t)
      from.current = v
      setShown(v)
      if (t < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [value, duration, reduce])
  return <Text style={[{ fontVariant: ['tabular-nums'] }, style]}>{format(shown)}</Text>
}
