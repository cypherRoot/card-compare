import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { SlideInDown, SlideOutDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { go, useApp, type Screen } from '../lib/store'
import { C, F, NAV_H } from '../lib/theme'
import { Bookmark, Home, Spark, Versus } from './Icons'
import { Tap } from './Tap'

const ITEMS: { key: Screen; label: string; Icon: typeof Home }[] = [
  { key: 'home', label: 'Home', Icon: Home },
  { key: 'results', label: 'Matches', Icon: Spark },
  { key: 'compare', label: 'Compare', Icon: Versus },
  { key: 'saved', label: 'Saved', Icon: Bookmark },
]

export function BottomNav({ screen }: { screen: Screen }) {
  const insets = useSafeAreaInsets()
  const saved = useApp((s) => s.saved.length)
  const [w, setW] = useState(0)
  const idx = Math.max(0, ITEMS.findIndex((i) => i.key === screen))
  const x = useSharedValue(0)
  const cell = (w - 12) / ITEMS.length
  useEffect(() => { if (w) x.value = withSpring(idx * cell, { damping: 34, stiffness: 500 }) }, [idx, cell, w, x])
  const glow = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))

  return (
    <Animated.View entering={SlideInDown.springify().damping(30)} exiting={SlideOutDown}
      style={[st.nav, { bottom: 16 + insets.bottom }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && <Animated.View style={[st.glow, { width: cell }, glow]} />}
      {ITEMS.map(({ key, label, Icon }) => {
        const on = screen === key
        return (
          <Tap key={key} role="tab" state={{ selected: on }} label={label} onPress={() => go(key)} scale={0.88} style={st.item}>
            <Hop on={on}><Icon color={on ? C.acid : C.muted} /></Hop>
            <Text style={[st.label, on && { color: C.acid, fontFamily: F.body700 }]}>{label}</Text>
            {key === 'saved' && saved > 0 && <View style={st.badge}><Text style={st.badgeText}>{saved}</Text></View>}
          </Tap>
        )
      })}
    </Animated.View>
  )
}

function Hop({ on, children }: { on: boolean; children: React.ReactNode }) {
  const y = useSharedValue(0)
  useEffect(() => { if (on) y.value = withSequence(withTiming(-4, { duration: 150 }), withTiming(0, { duration: 200 })) }, [on, y])
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  return <Animated.View style={s}>{children}</Animated.View>
}

const st = StyleSheet.create({
  nav: {
    position: 'absolute', left: 16, right: 16, height: NAV_H, borderRadius: 22, backgroundColor: 'rgba(23,23,28,0.96)',
    borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', padding: 6, zIndex: 20,
  },
  glow: { position: 'absolute', left: 6, top: 6, bottom: 6, borderRadius: 16, backgroundColor: 'rgba(212,255,58,0.08)', borderWidth: 1, borderColor: 'rgba(212,255,58,0.2)' },
  item: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 16 },
  label: { color: C.muted, fontSize: 11, fontFamily: F.body500 },
  badge: { position: 'absolute', top: 2, right: '22%', minWidth: 16, height: 16, borderRadius: 8, backgroundColor: C.acid, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: C.ink, fontSize: 10, fontFamily: F.body700 },
})
