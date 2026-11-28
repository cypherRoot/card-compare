import * as Haptics from 'expo-haptics'
import type { ReactNode } from 'react'
import { Pressable, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

const APressable = Animated.createAnimatedComponent(Pressable)

/** Pressable with a springy press-in (the web version's whileTap). */
export function Tap({ onPress, style, children, scale = 0.96, press, haptic = true, disabled, label, role = 'button', state }: {
  onPress?: () => void
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  scale?: number
  /** extra offset while pressed, for the hard-shadow CTA */
  press?: { x: number; y: number }
  haptic?: boolean
  disabled?: boolean
  label?: string
  role?: 'button' | 'link' | 'tab'
  state?: AccessibilityState
}) {
  const p = useSharedValue(0)
  const a = useAnimatedStyle(() => ({
    transform: [
      { translateX: (press?.x ?? 0) * p.value },
      { translateY: (press?.y ?? 0) * p.value },
      { scale: 1 - (1 - scale) * p.value },
    ],
  }))
  return (
    <APressable
      accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ disabled, ...state }} disabled={disabled}
      onPressIn={() => { p.value = withSpring(1, { damping: 18, stiffness: 600 }) }}
      onPressOut={() => { p.value = withSpring(0, { damping: 12, stiffness: 400 }) }}
      onPress={() => { if (haptic) Haptics.selectionAsync().catch(() => undefined); onPress?.() }}
      style={[style, a]}
    >
      {children}
    </APressable>
  )
}
