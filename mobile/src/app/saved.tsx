import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, FadeInDown, LinearTransition, SlideOutLeft, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { Cta } from '../components/Cta'
import { Dots } from '../components/Dots'
import { Bookmark, Close } from '../components/Icons'
import { MiniCard } from '../components/MiniCard'
import { Rise, Screen } from '../components/Screen'
import { Tap } from '../components/Tap'
import { CARD_BY_ID } from '../lib/data'
import { rupees, shortName } from '../lib/format'
import { valueCard } from '../lib/rank'
import { go, useApp } from '../lib/store'
import { C, F, S } from '../lib/theme'

export default function Saved() {
  const app = useApp()
  const cards = app.saved.map((id) => CARD_BY_ID.get(id)).filter((c) => !!c)
  return (
    <Screen>
      <Rise i={0} style={S.topbar}>
        <Text style={S.wordmark}>card<Text style={S.accent}>/</Text>compare</Text>
      </Rise>
      <Rise i={1} style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        <Text style={S.eyebrow}>{cards.length} saved</Text>
        <Text style={[S.h1sm, { marginTop: 6 }]}>Your <Text style={S.accent}>stash</Text></Text>
      </Rise>

      {cards.length === 0 && (
        <Rise i={2} style={[S.panel, { marginHorizontal: 20, marginTop: 22, padding: 24, borderRadius: 28, gap: 14, overflow: 'hidden' }]}>
          <Dots />
          <Wobble />
          <Text style={S.h2}>Nothing saved yet.</Text>
          <Text style={[S.muted, { lineHeight: 21 }]}>Tap the bookmark on any card to keep it here, then line them up head to head.</Text>
          <Cta label="See my matches" onPress={() => go('results')} />
        </Rise>
      )}

      <View style={{ paddingHorizontal: 20, paddingTop: 22, gap: 10 }}>
        {cards.map((c, i) => {
          const v = valueCard(c, app.spend)
          return (
            <Animated.View key={c.id} layout={LinearTransition.springify().damping(26)} entering={FadeInDown.delay(i * 50).springify()}
              exiting={SlideOutLeft.duration(260)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Tap style={[S.rowCard, { flex: 1 }]} scale={0.98} onPress={() => go('detail', c.id)}>
                <MiniCard card={c} delay={i * 400} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 15, fontFamily: F.body700, color: C.bone }}>{shortName(c.name)}</Text>
                  <Text style={[S.muted, { fontSize: 12, marginTop: 2 }]}>{c.bank_name}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[S.display, { fontSize: 15 }]}>{v ? rupees(v.yearly) : '—'}</Text>
                  <Text style={[S.muted, { fontSize: 11 }]}>/year</Text>
                </View>
              </Tap>
              <Tap style={S.iconBtn} label={`Remove ${c.name}`} onPress={() => app.toggleSaved(c.id)}><Close /></Tap>
            </Animated.View>
          )
        })}
        {cards.length >= 2 && (
          <Tap style={st.primary} onPress={() => { app.setPair([cards[0].id, cards[1].id]); go('compare') }}>
            <Text style={{ fontFamily: F.body700, fontSize: 15, color: C.ink }}>Compare my top two</Text>
          </Tap>
        )}
      </View>
    </Screen>
  )
}

function Wobble() {
  const r = useSharedValue(-8)
  useEffect(() => {
    r.value = withRepeat(withSequence(withTiming(8, { duration: 1500, easing: Easing.inOut(Easing.sin) }), withTiming(-8, { duration: 1500, easing: Easing.inOut(Easing.sin) })), -1)
  }, [r])
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }))
  return (
    <Animated.View style={[st.wobble, a]}><Bookmark size={26} color={C.ink} /></Animated.View>
  )
}

const st = StyleSheet.create({
  wobble: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.acid, alignItems: 'center', justifyContent: 'center' },
  primary: { height: 52, borderRadius: 16, backgroundColor: C.acid, alignItems: 'center', justifyContent: 'center' },
})
