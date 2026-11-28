import type { ReactNode } from 'react'
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C, NAV_H } from '../lib/theme'

/** Scrolling screen body; leaves room for the floating nav or a bottom dock. */
export function Screen({ children, nav = true, dock = 0, top = true, scroll = true }: {
  children: ReactNode; nav?: boolean; dock?: number; top?: boolean; scroll?: boolean
}) {
  const insets = useSafeAreaInsets()
  const pb = (nav ? NAV_H + 40 : dock + 24) + insets.bottom
  const pt = top ? insets.top : 0
  if (!scroll) return <View style={{ flex: 1, backgroundColor: C.ink, paddingTop: pt, paddingBottom: pb }}>{children}</View>
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.ink }} contentContainerStyle={{ paddingTop: pt, paddingBottom: pb }}
      showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  )
}

/** Staggered rise-in, like the web version's `rise` variant. */
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(50 + i * 60).springify().damping(30).stiffness(320).withInitialValues({ transform: [{ translateY: 18 }] })} style={style}>
      {children}
    </Animated.View>
  )
}
