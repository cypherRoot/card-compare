import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn, ZoomOut } from 'react-native-reanimated'
import { Chip } from '../components/Chip'
import { Cta } from '../components/Cta'
import { Bookmark, Search, Spin } from '../components/Icons'
import { Rise, Screen } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { Tap } from '../components/Tap'
import { canApply, CARDS, CATEGORIES, categoryLabel, DATA, matchCategory } from '../lib/data'
import { pct, rupees, shortMerchant } from '../lib/format'
import { bestRule } from '../lib/rank'
import { go, useApp } from '../lib/store'
import { C, F, S } from '../lib/theme'
import { bankCount, MYSTERY_FACE } from '../lib/view'
import { CardStage } from '../three/CardStage'

const FEATURED = ['food_delivery', 'online_shopping', 'fuel', 'travel', 'utilities', 'upi']
const chipLabel = (k: string) => (k === 'utilities' ? 'Bills' : categoryLabel(k))

/** Sticker copy for a category: best rate and cheapest fee among cards that reward it. */
function stickersFor(key: string) {
  let best: { v: number; text: string } | null = null
  let cheapest = Infinity
  for (const c of CARDS) {
    if (!canApply(c)) continue
    const r = bestRule(c, key)
    if (!r || r.category !== key || r.value_pct == null) continue
    const where = shortMerchant(r.merchants) ?? categoryLabel(key).toLowerCase()
    if (!best || r.value_pct > best.v) best = { v: r.value_pct, text: `${pct(r.value_pct)} on ${where}` }
    if (c.fees.annual_inr != null) cheapest = Math.min(cheapest, c.fees.annual_inr)
  }
  return {
    a: best?.text ?? `${categoryLabel(key)} rewards`,
    b: cheapest === 0 ? '₹0 yearly fee' : cheapest < Infinity ? `from ${rupees(cheapest)}/yr` : 'fees vary',
  }
}

export default function Home() {
  const focus = useApp((s) => s.focus)
  const setFocus = useApp((s) => s.setFocus)
  const [q, setQ] = useState('')
  const [spins, setSpins] = useState(0)
  const [more, setMore] = useState(false)
  const stickers = useMemo(() => stickersFor(focus), [focus])
  const chips = FEATURED.includes(focus) ? FEATURED : [focus, ...FEATURED.slice(0, 5)]

  const pick = (k: string) => { if (k !== focus) { setFocus(k); setSpins((s) => s + 1) } }
  const onSearch = (v: string) => { setQ(v); const k = matchCategory(v); if (k) pick(k) }
  const find = () => { setSpins((s) => s + 2); setTimeout(() => go('spend'), 380) }

  return (
    <Screen>
      <Rise i={0} style={S.topbar}>
        <Text style={S.wordmark}>card<Text style={S.accent}>/</Text>compare</Text>
        <Tap style={S.iconBtn} label="Saved cards" onPress={() => go('saved')}><Bookmark size={18} /></Tap>
      </Rise>

      <Rise i={1} style={{ paddingHorizontal: 20, paddingTop: 18 }}>
        <Text style={S.h1}>Which card{'\n'}actually </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Highlight>pays you</Highlight>
          <Text style={S.h1}> back?</Text>
        </View>
      </Rise>

      <Rise i={2} style={{ height: 280, marginTop: 6 }}>
        <Ring />
        <CardStage label="Your card, in 3D. Drag to spin." style={StyleSheet.absoluteFill} camZ={6.6} shadowY={-1.35}
          cards={[{ face: MYSTERY_FACE, rest: [14, -24, -7], position: [0.15, 0.12, 0], spins, float: true, holo: 0.45 }]}
          onFlick={() => setSpins((s) => s + 1)} />
        <Sticker key={`a-${focus}`} text={stickers.a} bg={C.acid} rot={8} style={{ top: 18, right: 18 }} delay={150} />
        <Sticker key={`b-${focus}`} text={stickers.b} bg={C.bone} rot={-9} style={{ bottom: 44, left: 16 }} delay={250} phase={1400} />
        <View pointerEvents="none" style={st.hint}>
          <Spin color={C.muted} /><Text style={[S.mono, { fontSize: 11 }]}>drag to spin · three.js</Text>
        </View>
      </Rise>

      <View style={{ paddingHorizontal: 20, paddingTop: 10, gap: 14 }}>
        <Rise i={3}>
          <SearchBox value={q} onChange={onSearch} onSubmit={find} />
        </Rise>
        <Rise i={4} style={st.chips}>
          {chips.map((k) => <Chip key={k} label={chipLabel(k)} on={focus === k} onPress={() => pick(k)} />)}
          <Chip ghost label={`+${CATEGORIES.length - 6} more`} onPress={() => setMore(true)} />
        </Rise>
        <Rise i={5}><Cta label="Find my card" onPress={find} /></Rise>
        <Rise i={6}>
          <Text style={[S.mono, { fontSize: 11, textAlign: 'center', letterSpacing: 0.3 }]}>
            {DATA.cards.length} cards · {bankCount} banks · every number has a receipt
          </Text>
        </Rise>
      </View>

      <Sheet open={more} onClose={() => setMore(false)} title="Where does your money go?">
        <View style={st.chips}>
          {CATEGORIES.map((c) => <Chip key={c.key} label={chipLabel(c.key)} on={focus === c.key} onPress={() => { pick(c.key); setMore(false) }} />)}
        </View>
      </Sheet>
    </Screen>
  )
}

function Highlight({ children }: { children: string }) {
  const s = useSharedValue(0)
  useEffect(() => { s.value = withDelay(250, withSpring(1, { stiffness: 300, damping: 12 })) }, [s])
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${6 - 8 * s.value}deg` }, { scale: 0.6 + 0.4 * s.value }] }))
  return (
    <Animated.View style={[{ backgroundColor: C.acid, borderRadius: 10, paddingHorizontal: 8 }, a]}>
      <Text style={[S.h1, { color: C.ink }]}>{children}</Text>
    </Animated.View>
  )
}

function Ring() {
  const r = useSharedValue(0)
  useEffect(() => { r.value = withRepeat(withTiming(360, { duration: 40000, easing: Easing.linear }), -1, false) }, [r])
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }))
  return <Animated.View pointerEvents="none" style={[st.ring, a]} />
}

function Sticker({ text, bg, rot, style, delay, phase = 0 }: { text: string; bg: string; rot: number; style: object; delay: number; phase?: number }) {
  const b = useSharedValue(0)
  useEffect(() => {
    b.value = withDelay(phase, withRepeat(withSequence(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })), -1))
  }, [b, phase])
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * b.value }, { rotate: `${rot + 3 * b.value}deg` }] }))
  return (
    <Animated.View pointerEvents="none" entering={ZoomIn.delay(delay).springify().stiffness(400).damping(14)} exiting={ZoomOut} style={[st.stickerWrap, style]}>
      <Animated.View style={[st.sticker, { backgroundColor: bg }, a]}>
        <Text style={st.stickerText}>{text}</Text>
      </Animated.View>
    </Animated.View>
  )
}

function SearchBox({ value, onChange, onSubmit }: { value: string; onChange: (v: string) => void; onSubmit: () => void }) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={[st.search, focused && { borderColor: C.acid }]}>
      <Search color={C.muted} />
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={onSubmit} returnKeyType="search"
        placeholder="swiggy, petrol, flights, rent…" placeholderTextColor={C.muted} autoCorrect={false} autoCapitalize="none"
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} accessibilityLabel="Search where you spend"
        style={st.input} selectionColor={C.acid} />
    </View>
  )
}

const st = StyleSheet.create({
  ring: { position: 'absolute', width: 250, height: 250, borderRadius: 125, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, alignSelf: 'center', top: 15 },
  hint: { position: 'absolute', bottom: 6, right: 20, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stickerWrap: { position: 'absolute', zIndex: 2 },
  sticker: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 2, borderColor: C.ink },
  stickerText: { fontFamily: F.mono700, fontSize: 12, color: C.ink },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 16 },
  input: { flex: 1, color: C.bone, fontFamily: F.body, fontSize: 16, paddingVertical: 0 },
})
