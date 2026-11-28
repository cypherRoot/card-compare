import { StyleSheet, Text } from 'react-native'
import Animated, { FadeOutDown, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import { C, F } from '../lib/theme'

const useToast = create<{ msg: string | null; n: number }>(() => ({ msg: null, n: 0 }))
let timer: ReturnType<typeof setTimeout> | undefined

export function toast(msg: string) {
  useToast.setState((s) => ({ msg, n: s.n + 1 }))
  clearTimeout(timer)
  timer = setTimeout(() => useToast.setState({ msg: null }), 1800)
}

export function Toaster() {
  const { msg, n } = useToast()
  const insets = useSafeAreaInsets()
  if (!msg) return null
  return (
    <Animated.View key={n} pointerEvents="none" entering={ZoomIn.springify().damping(14)} exiting={FadeOutDown}
      style={[st.wrap, { bottom: 100 + insets.bottom }]} accessibilityLiveRegion="polite">
      <Text style={st.toast}>{msg}</Text>
    </Animated.View>
  )
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 60 },
  toast: {
    backgroundColor: C.bone, color: C.ink, fontFamily: F.body700, fontSize: 14, paddingHorizontal: 18, paddingVertical: 12,
    borderRadius: 999, overflow: 'hidden', transform: [{ rotate: '-1deg' }],
    boxShadow: `4px 4px 0 ${C.ultra}`,
  },
})
