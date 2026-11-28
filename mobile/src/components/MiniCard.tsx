import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated'
import type { Card } from '../lib/data'
import { lookFor } from '../lib/cardStyle'

/** Small tilted card swatch with a sheen that sweeps across now and then. */
export function MiniCard({ card, delay = 0 }: { card: Card; delay?: number }) {
  const sheen = useSharedValue(0)
  useEffect(() => {
    sheen.value = withDelay(delay, withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.quad) }), -1, false))
  }, [delay, sheen])
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: -60 + sheen.value * 140 }, { rotate: '25deg' }], opacity: sheen.value < 0.35 ? 1 : 0 }))
  return (
    <View style={[st.card, { backgroundColor: lookFor(card).bg }]}>
      <Animated.View style={[st.sheen, s]} />
    </View>
  )
}

const st = StyleSheet.create({
  card: {
    width: 58, height: 38, borderRadius: 7, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
    transform: [{ perspective: 200 }, { rotateY: '-18deg' }],
  },
  sheen: { position: 'absolute', top: -20, bottom: -20, width: 14, backgroundColor: 'rgba(255,255,255,0.5)' },
})
