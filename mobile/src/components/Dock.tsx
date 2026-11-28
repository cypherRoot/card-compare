import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '../lib/theme'

/** Bottom action dock for screens without the nav. */
export function Dock({ children, row, delay = 200 }: { children: ReactNode; row?: boolean; delay?: number }) {
  const insets = useSafeAreaInsets()
  return (
    <Animated.View entering={SlideInDown.delay(delay).springify().stiffness(260).damping(30)}
      style={[st.dock, row && st.row, { paddingBottom: (row ? 22 : 24) + insets.bottom }]}>
      {children}
    </Animated.View>
  )
}

const st = StyleSheet.create({
  dock: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: 20, gap: 12,
    backgroundColor: 'rgba(11,11,14,0.96)', borderTopWidth: 1.5, borderTopColor: C.line, zIndex: 20,
  },
  row: { flexDirection: 'row', gap: 10, paddingTop: 14, alignItems: 'center' },
})
