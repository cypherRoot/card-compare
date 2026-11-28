import { Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { C, S } from '../lib/theme'

export function Pills({ good, bad, delay = 0 }: { good: string | null; bad: string[]; delay?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {good && (
        <Animated.View entering={ZoomIn.delay(delay).springify().damping(12)} style={[S.pill, S.pillGood]}>
          <Text style={[S.pillText, { color: C.acid }]}>{good}</Text>
        </Animated.View>
      )}
      {bad.map((b, i) => (
        <Animated.View key={b} entering={ZoomIn.delay(delay + 60 * (i + 1)).springify().damping(12)} style={[S.pill, S.pillBad]}>
          <Text style={[S.pillText, { color: C.flare }]}>{b}</Text>
        </Animated.View>
      ))}
    </View>
  )
}
