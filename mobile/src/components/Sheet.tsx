import { useEffect, useState, type ReactNode } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C, S } from '../lib/theme'

/** Bottom sheet: springs up, drag down (or tap the scrim) to close. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [mounted, setMounted] = useState(open)
  const y = useSharedValue(height)
  const fade = useSharedValue(0)

  useEffect(() => {
    if (open) {
      setMounted(true)
      y.value = height
      y.value = withSpring(0, { damping: 36, stiffness: 380 })
      fade.value = withTiming(1, { duration: 200 })
    } else if (mounted) {
      fade.value = withTiming(0, { duration: 180 })
      y.value = withTiming(height, { duration: 220 }, (done) => { if (done) runOnJS(setMounted)(false) })
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const drag = Gesture.Pan()
    .onChange((e) => { y.value = Math.max(0, y.value + e.changeY * (y.value < 0 ? 0.2 : 1)) })
    .onEnd((e) => {
      if (y.value > 100 || e.velocityY > 500) runOnJS(onClose)()
      else y.value = withSpring(0, { damping: 30, stiffness: 400 })
    })

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const scrimStyle = useAnimatedStyle(() => ({ opacity: fade.value }))

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, st.scrim, scrimStyle]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View style={[st.sheet, { maxHeight: height * 0.8, paddingBottom: 24 + insets.bottom }, sheetStyle]} accessibilityViewIsModal>
          <GestureDetector gesture={drag}>
            <View style={{ paddingTop: 10 }}>
              <View style={st.grab} />
              <Text style={[S.h2, { marginBottom: 14 }]}>{title}</Text>
            </View>
          </GestureDetector>
          <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  )
}

const st = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.surface, borderWidth: 1.5, borderBottomWidth: 0,
    borderColor: C.line, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20,
  },
  grab: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center', marginTop: 4, marginBottom: 14 },
})
