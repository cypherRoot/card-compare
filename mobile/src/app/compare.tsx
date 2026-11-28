import { useEffect, useMemo, useState } from 'react'
import { Share, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated'
import { CountUp } from '../components/CountUp'
import { Dots } from '../components/Dots'
import { Back, Swap } from '../components/Icons'
import { MiniCard } from '../components/MiniCard'
import { Rise, Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { Tap } from '../components/Tap'
import { lookFor } from '../lib/cardStyle'
import { CARD_BY_ID } from '../lib/data'
import { duel } from '../lib/duel'
import { shortName } from '../lib/format'
import { back, useApp } from '../lib/store'
import { C, F, S } from '../lib/theme'
import { faceFor, useRanking } from '../lib/view'
import { CardStage } from '../three/CardStage'

export default function Compare() {
  const app = useApp()
  const { ranked, top } = useRanking()
  const [picking, setPicking] = useState<0 | 1 | null>(null)
  const ids = ranked.map((r) => r.card.id)
  const l = (app.pair[0] && CARD_BY_ID.get(app.pair[0])) || CARD_BY_ID.get(ids[0] ?? '')
  const r = (app.pair[1] && app.pair[1] !== l?.id && CARD_BY_ID.get(app.pair[1])) || CARD_BY_ID.get(ids.find((x) => x !== l?.id) ?? '')
  const data = useMemo(() => (l && r ? duel(l, r, app.spend, top) : null), [l, r, app.spend, top])

  if (!l || !r || !data) {
    return (
      <Screen>
        <Rise i={0} style={S.topbar}><Text style={S.wordmark}>Head to head</Text></Rise>
        <Rise i={1} style={[S.panel, { margin: 20, padding: 22 }]}>
          <Text style={S.h2}>Need two cards.</Text>
          <Text style={[S.muted, { marginTop: 8 }]}>Add some spend or loosen a filter so we have cards to line up.</Text>
        </Rise>
      </Screen>
    )
  }

  // each side's colour is its card colour, unless that colour would read as plain text or as the other side
  const NEUTRAL = ['#17171C', '#24242B', '#F4F2EC', '#D4FF3A']
  const lc = NEUTRAL.includes(lookFor(l).bg) ? '#FF8A3D' : lookFor(l).bg
  const rc0 = lookFor(r).bg
  const rc = rc0 === lc || NEUTRAL.includes(rc0) ? (lc === '#5CE1FF' ? '#A98BFF' : '#5CE1FF') : rc0
  const wins = { l: data.rows.filter((x) => x.win === 'l').length, r: data.rows.filter((x) => x.win === 'r').length, t: data.rows.filter((x) => x.win === 't').length }

  const swap = () => app.setPair([r.id, l.id])
  const share = async () => {
    try { await Share.share({ title: 'Card duel', message: `${shortName(l.name)} vs ${shortName(r.name)}: ${data.verdict} — via card/compare` }) } catch { /* cancelled */ }
  }
  const options = [...new Set([...app.saved, ...ids.slice(0, 20)])].map((id) => CARD_BY_ID.get(id)!).filter(Boolean)

  return (
    <Screen>
      <Rise i={0} style={S.topbar}>
        <Tap style={S.iconBtn} label="Back" onPress={back}><Back /></Tap>
        <Text style={[S.display, { fontSize: 16 }]}>Head to head</Text>
        <SwapBtn onPress={swap} />
      </Rise>

      <View style={{ height: 260, marginTop: 10 }}>
        <Dots />
        <CardStage label={`${l.name} versus ${r.name}, in 3D`} style={StyleSheet.absoluteFill} camZ={8} shadowY={-1.25}
          cards={[
            { face: faceFor(l), rest: [6, 32, -8], position: [-1.62, 0.3, 0], scale: 0.66, enterFrom: [-4, 0, 0], float: true },
            { face: faceFor(r), rest: [6, -32, 8], position: [1.62, 0.3, 0], scale: 0.66, enterFrom: [4, 0, 0], float: true, delay: 0.08 },
          ]} />
        <VsBadge />
        <View pointerEvents="none" style={st.score}>
          <View>
            <CountUp value={wins.l} format={(n) => String(Math.round(n))} style={[st.big, { color: lc }]} />
            <Text style={[S.muted, { fontSize: 12 }]}>rows won</Text>
          </View>
          <Text style={[S.mono, { fontSize: 11, paddingBottom: 6 }]}>{wins.t} TIE{wins.t === 1 ? '' : 'S'}</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <CountUp value={wins.r} format={(n) => String(Math.round(n))} style={[st.big, { color: rc }]} />
            <Text style={[S.muted, { fontSize: 12 }]}>rows won</Text>
          </View>
        </View>
      </View>

      <Animated.View key={data.verdict} entering={ZoomIn.delay(750).springify().stiffness(300).damping(18)} style={st.verdict}>
        <Text style={{ fontFamily: F.mono700, fontSize: 11, letterSpacing: 0.5, color: C.ink }}>THE VERDICT</Text>
        <Text style={{ fontFamily: F.body700, fontSize: 16, lineHeight: 22, marginTop: 4, color: C.ink }}>{data.verdict}</Text>
      </Animated.View>

      <View style={st.table} accessibilityLabel="Card comparison">
        <View style={[st.tr, { backgroundColor: C.surface, borderTopWidth: 0 }]}>
          <Tap onPress={() => setPicking(0)} style={{ flex: 1 }} label={`Change ${l.name}`}>
            <Text numberOfLines={1} style={[st.th, { color: lc }]}>{shortName(l.name).toUpperCase()} ▾</Text>
          </Tap>
          <View style={{ width: 96 }} />
          <Tap onPress={() => setPicking(1)} style={{ flex: 1 }} label={`Change ${r.name}`}>
            <Text numberOfLines={1} style={[st.th, { color: rc, textAlign: 'right' }]}>▾ {shortName(r.name).toUpperCase()}</Text>
          </Tap>
        </View>
        {data.rows.map((row, i) => (
          <Animated.View key={`${row.label}-${l.id}-${r.id}`} entering={FadeInDown.delay(800 + i * 50).springify().damping(28)} style={st.tr}>
            <Text style={[st.cell, { color: row.win === 'l' ? lc : row.win === 'r' ? C.dim : C.bone }]}>{row.l}</Text>
            <Text style={st.rowLabel}>{row.label}</Text>
            <Text style={[st.cell, { textAlign: 'right', color: row.win === 'r' ? rc : row.win === 'l' ? C.dim : C.bone }]}>{row.r}</Text>
          </Animated.View>
        ))}
      </View>

      <Rise i={4} style={{ paddingHorizontal: 20, paddingTop: 20, flexDirection: 'row', gap: 10 }}>
        <Tap style={[st.btn, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line }]} onPress={() => setPicking(1)}>
          <Text style={st.btnText}>+ Pick another card</Text>
        </Tap>
        <Tap style={[st.btn, { backgroundColor: C.bone }]} onPress={share}>
          <Text style={[st.btnText, { color: C.ink }]}>Share this duel</Text>
        </Tap>
      </Rise>

      <Sheet open={picking != null} onClose={() => setPicking(null)} title={picking === 0 ? 'Swap the left card' : 'Swap the right card'}>
        <View style={{ gap: 8 }}>
          {options.filter((c) => c.id !== l.id && c.id !== r.id).map((c, i) => (
            <Animated.View key={c.id} entering={ZoomIn.delay(i * 40).springify().damping(16)}>
              <Tap style={S.rowCard} scale={0.98} onPress={() => { app.setPair(picking === 0 ? [c.id, r.id] : [l.id, c.id]); setPicking(null) }}>
                <MiniCard card={c} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 15, fontFamily: F.body700, color: C.bone }}>{shortName(c.name)}</Text>
                  <Text style={[S.muted, { fontSize: 12 }]}>{c.bank_name}{app.saved.includes(c.id) ? ' · saved' : ''}</Text>
                </View>
              </Tap>
            </Animated.View>
          ))}
        </View>
      </Sheet>
    </Screen>
  )
}

function SwapBtn({ onPress }: { onPress: () => void }) {
  const r = useSharedValue(0)
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }))
  return (
    <Tap style={S.iconBtn} label="Swap cards" onPress={() => { r.value = withSpring(r.value + 180, { damping: 14 }); onPress() }}>
      <Animated.View style={a}><Swap /></Animated.View>
    </Tap>
  )
}

function VsBadge() {
  const s = useSharedValue(0)
  useEffect(() => { s.value = withDelay(550, withSequence(withTiming(1.35, { duration: 300 }), withSpring(1, { damping: 8 }))) }, [s])
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }, { rotate: `${-120 + 108 * Math.min(1, s.value)}deg` }] }))
  return (
    <Animated.View pointerEvents="none" style={[st.vs, a]}>
      <Text style={{ fontFamily: F.display900, fontSize: 21, color: C.ink }}>VS</Text>
    </Animated.View>
  )
}

const st = StyleSheet.create({
  vs: { position: 'absolute', alignSelf: 'center', top: 62, width: 70, height: 70, borderRadius: 35, backgroundColor: C.acid, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  score: { position: 'absolute', left: 20, right: 20, bottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  big: { fontFamily: F.display900, fontSize: 42, lineHeight: 46 },
  verdict: { marginHorizontal: 20, marginTop: 8, padding: 16, borderRadius: 20, backgroundColor: C.acid, transform: [{ rotate: '-1deg' }] },
  table: { marginHorizontal: 20, marginTop: 20, borderRadius: 22, borderWidth: 1.5, borderColor: C.line, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1.5, borderTopColor: C.line },
  th: { fontFamily: F.mono, fontSize: 11 },
  cell: { flex: 1, fontFamily: F.display, fontSize: 14 },
  rowLabel: { width: 96, fontFamily: F.body, fontSize: 12, color: C.muted, textAlign: 'center', lineHeight: 15 },
  btn: { flex: 1, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: F.body700, fontSize: 14, color: C.bone },
})
