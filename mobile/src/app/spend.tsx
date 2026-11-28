import Slider from '@react-native-community/slider'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated'
import { CountUp } from '../components/CountUp'
import { Cta } from '../components/Cta'
import { Dock } from '../components/Dock'
import { Back, Plus } from '../components/Icons'
import { Rise, Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { Chip } from '../components/Chip'
import { Tap } from '../components/Tap'
import { CATEGORIES, categoryLabel } from '../lib/data'
import { rupees } from '../lib/format'
import { topCategory } from '../lib/rank'
import { back, go, useApp } from '../lib/store'
import { C, F, S } from '../lib/theme'

const MAX = 20000
const label = (k: string) => (k === 'utilities' ? 'Bills' : categoryLabel(k))

export default function Spend() {
  const { spend, tiles, setSpend, addTile } = useApp()
  const [adding, setAdding] = useState(false)
  const top = topCategory(spend)
  const total = Object.values(spend).reduce((a, b) => a + b, 0)
  const rest = CATEGORIES.filter((c) => !tiles.includes(c.key))

  return (
    <View style={{ flex: 1, backgroundColor: C.ink }}>
      <Screen nav={false} dock={150}>
        <Rise i={0} style={S.topbar}>
          <Tap style={S.iconBtn} label="Back" onPress={back}><Back /></Tap>
          <View style={{ flexDirection: 'row', gap: 6 }} accessible accessibilityLabel="Step 2 of 3">
            {[1, 1, 0].map((on, i) => <StepDot key={i} on={!!on} i={i} />)}
          </View>
          <Tap onPress={() => go('results')} style={{ height: 44, paddingHorizontal: 14, justifyContent: 'center' }}>
            <Text style={[S.muted, { fontSize: 14, fontFamily: F.body500 }]}>Skip</Text>
          </Tap>
        </Rise>

        <Rise i={1} style={{ paddingHorizontal: 20, paddingTop: 18 }}>
          <Text style={S.h1sm}>What's your{'\n'}monthly <Text style={S.accent}>damage?</Text></Text>
          <Text style={[S.muted, { marginTop: 10, fontSize: 15, lineHeight: 21 }]}>Rough numbers are fine. We only use them to do the maths.</Text>
        </Rise>

        <View style={st.tiles}>
          {tiles.map((k, i) => <SpendTile key={k} k={k} i={i} v={spend[k] ?? 0} top={k === top} onChange={(v) => setSpend(k, v)} />)}
          {rest.length > 0 && (
            <Rise i={tiles.length + 2} style={st.half}>
              <Tap onPress={() => setAdding(true)} style={st.add} label="Add category">
                <Plus />
                <Text style={{ fontFamily: F.body700, fontSize: 14, color: C.bone }}>Add category</Text>
                <Text numberOfLines={1} style={[S.muted, { fontSize: 12 }]}>{rest.slice(0, 3).map((c) => c.label.toLowerCase()).join(', ')}…</Text>
              </Tap>
            </Rise>
          )}
        </View>
      </Screen>

      <Dock>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={S.eyebrow}>You spend / month</Text>
          <CountUp value={total} duration={0.4} style={[S.display, { fontSize: 22 }]} />
        </View>
        <Cta label="Show my matches" disabled={total === 0} onPress={() => go('results')} />
      </Dock>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a category">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {rest.map((c) => <Chip key={c.key} label={label(c.key)} onPress={() => { addTile(c.key); setAdding(false) }} />)}
        </View>
      </Sheet>
    </View>
  )
}

function StepDot({ on, i }: { on: boolean; i: number }) {
  const w = useSharedValue(6)
  useEffect(() => { w.value = withSpring(22, { damping: 18 }) }, [w])
  const a = useAnimatedStyle(() => ({ width: w.value }))
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: on ? C.acid : C.line, marginLeft: i ? 0 : 0 }, a]} />
}

function SpendTile({ k, i, v, top, onChange }: { k: string; i: number; v: number; top: boolean; onChange: (v: number) => void }) {
  const wob = useSharedValue(0)
  useEffect(() => {
    if (top) wob.value = withSequence(withTiming(-1.5, { duration: 100 }), withTiming(1, { duration: 120 }), withTiming(0, { duration: 140 }))
  }, [top, wob])
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${wob.value}deg` }] }))
  const on = v > 0
  const bg = top ? C.acid : on ? C.surface : C.ink2
  const fg = top ? C.ink : on ? C.bone : C.muted
  const track = top ? C.ink : on ? C.ultra : C.muted
  return (
    <Rise i={i + 2} style={st.half}>
      <Animated.View layout={LinearTransition.springify()} style={[st.tile, a, {
        backgroundColor: bg, borderColor: top ? C.acid : on ? C.ultra : C.line, borderStyle: top || on ? 'solid' : 'dashed',
      }]}>
        <Text style={{ fontFamily: F.body700, fontSize: 13, color: fg }}>{label(k)}</Text>
        <Text style={{ fontFamily: F.display, fontSize: 21, letterSpacing: -0.5, color: fg, fontVariant: ['tabular-nums'] }}>{rupees(v)}</Text>
        <Slider style={{ marginHorizontal: -10, height: 28 }} minimumValue={0} maximumValue={MAX} step={500} value={v}
          onValueChange={onChange} minimumTrackTintColor={track} maximumTrackTintColor={top ? 'rgba(11,11,14,0.25)' : 'rgba(255,255,255,0.25)'}
          thumbTintColor={track} accessibilityLabel={`${label(k)} spend`} accessibilityValue={{ text: `${rupees(v)} a month` }} />
        {top && (
          <Animated.View entering={ZoomIn.springify().stiffness(500).damping(18)} style={st.tag}>
            <Text style={st.tagText}>TOP SPEND</Text>
          </Animated.View>
        )}
      </Animated.View>
    </Rise>
  )
}

const st = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, paddingTop: 18, gap: 10 },
  half: { width: '48.5%', flexGrow: 1, flexBasis: '45%' },
  tile: { borderRadius: 20, padding: 14, gap: 6, borderWidth: 1.5 },
  tag: { position: 'absolute', top: -8, right: 10, backgroundColor: C.ink, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, transform: [{ rotate: '6deg' }] },
  tagText: { color: C.acid, fontFamily: F.mono700, fontSize: 10 },
  add: { borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, padding: 14, gap: 4, minHeight: 112, justifyContent: 'center' },
})
