import { StyleSheet, Text } from 'react-native'
import Animated, { LinearTransition } from 'react-native-reanimated'
import { C, F } from '../lib/theme'
import { Tap } from './Tap'

export function Chip({ label, on, onPress, sm, light, ghost }: {
  label: string; on?: boolean; onPress: () => void; sm?: boolean; light?: boolean; ghost?: boolean
}) {
  const bg = on ? (light ? C.bone : C.acid) : ghost ? 'transparent' : C.surface
  return (
    <Animated.View layout={LinearTransition.springify().damping(20)}>
      <Tap onPress={onPress} state={{ selected: !!on }}
        style={[st.chip, sm && st.sm, { backgroundColor: bg, borderColor: on ? bg : C.line, borderStyle: ghost ? 'dashed' : 'solid' }]}>
        <Text style={[st.text, sm && { fontSize: 13 }, { color: on ? C.ink : ghost ? C.muted : C.bone, fontFamily: on ? F.body700 : F.body500 }]}>{label}</Text>
      </Tap>
    </Animated.View>
  )
}

const st = StyleSheet.create({
  chip: { height: 38, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  sm: { height: 36 },
  text: { fontSize: 14 },
})
