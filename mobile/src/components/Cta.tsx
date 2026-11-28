import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { C, F } from '../lib/theme'
import { Arrow } from './Icons'
import { Tap } from './Tap'

/** The lime call-to-action with the hard lilac shadow; it presses "into" its shadow. */
export function Cta({ label, onPress, center, disabled, style }: {
  label: string; onPress: () => void; center?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[{ opacity: disabled ? 0.5 : 1 }, style]}>
      <View style={st.shadow} />
      <Tap onPress={onPress} disabled={disabled} scale={0.985} press={{ x: 3, y: 3 }} style={[st.cta, center && st.center]}>
        <Text style={[st.text, center && { fontSize: 14 }]}>{label}</Text>
        {!center && <View style={st.knob}><Arrow color={C.acid} /></View>}
      </Tap>
    </View>
  )
}

const st = StyleSheet.create({
  shadow: { position: 'absolute', left: 4, top: 4, right: -4, bottom: -4, borderRadius: 18, backgroundColor: C.ultra },
  cta: { height: 58, borderRadius: 18, backgroundColor: C.acid, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 22, paddingRight: 8 },
  center: { justifyContent: 'center', paddingHorizontal: 16 },
  text: { fontFamily: F.display, fontSize: 16, color: C.ink },
  knob: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
})
