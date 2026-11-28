import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { Linking, Share, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Cta } from '../components/Cta'
import { Dock } from '../components/Dock'
import { Back, Bookmark, Check, External, Info, Share as ShareIcon, Warn } from '../components/Icons'
import { Rise, Screen } from '../components/Screen'
import { Tap } from '../components/Tap'
import { toast } from '../components/Toast'
import { heroWord, lookFor } from '../lib/cardStyle'
import { CARD_BY_ID, categoryLabel, isInviteOnly, isPaused, type Card, type Flag } from '../lib/data'
import { pct, rupees } from '../lib/format'
import { back, go, useApp } from '../lib/store'
import { C, F, S } from '../lib/theme'
import { faceFor, receiptFor, ruleWhere, useRanking, useValue } from '../lib/view'
import { CardStage } from '../three/CardStage'

const SEV: Record<string, { label: string; chip: string }> = {
  high: { label: 'HIGH', chip: '#FF8A3D' },
  medium: { label: 'MED', chip: '#FF8A3D' },
  low: { label: 'LOW', chip: '#A3A1AD' },
}
const BANNER = new Set(['not_available', 'invite_only'])

export default function Detail() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { ranked } = useRanking()
  const card = (id && CARD_BY_ID.get(id)) || ranked[0]?.card
  if (!card) return null
  return <DetailBody key={card.id} card={card} />
}

function DetailBody({ card }: { card: Card }) {
  const app = useApp()
  const insets = useSafeAreaInsets()
  const value = useValue(card)
  const look = lookFor(card)
  const [flipped, setFlipped] = useState(false)
  const [spins, setSpins] = useState(0)
  const saved = app.saved.includes(card.id)
  const word = heroWord(card)
  const rw = card.rewards
  const earn = [...(rw?.earn ?? [])].sort((a, b) => (b.value_pct ?? 0) - (a.value_pct ?? 0))
  const best = earn[0]
  const reds = card.flags.red.filter((f) => !BANNER.has(f.type))
  const banner = isPaused(card) ? 'The bank has stopped new applications for now.' : isInviteOnly(card) ? 'You can only get this card by invitation.' : null
  const fees = card.fees

  const share = async () => {
    const text = `${card.name}: ${value ? `${rupees(value.yearly)}/yr back on my spend` : 'check it out'} — via card/compare`
    try { await Share.share({ title: card.name, message: `${text} ${card.url}` }) } catch { /* cancelled */ }
  }
  const compare = () => {
    const other = app.pair.find((p) => p && p !== card.id) ?? null
    app.setPair([card.id, other])
    go('compare')
  }

  // stage wipes open top-to-bottom (web: clip-path inset)
  const wipe = useSharedValue(0)
  useEffect(() => { wipe.value = withTiming(1, { duration: 550, easing: Easing.bezier(0.7, 0, 0.2, 1) }) }, [wipe])
  const STAGE_H = 380 + insets.top
  const wipeStyle = useAnimatedStyle(() => ({ height: STAGE_H * wipe.value }))

  return (
    <View style={{ flex: 1, backgroundColor: C.ink }}>
      <Screen nav={false} top={false} dock={90}>
        <View style={{ height: STAGE_H }}>
          <Animated.View style={[{ overflow: 'hidden', backgroundColor: look.bg }, wipeStyle]}>
            <View style={{ height: STAGE_H }}>
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 40 + insets.top, opacity: 0.1 }}>
                {[0, 1, 2].map((i) => <Marquee key={i} word={word} color={look.ink} reverse={i % 2 === 1} />)}
              </View>
              <CardStage label={`${card.name}, in 3D. Drag to spin, or use Flip and Spin.`} style={[StyleSheet.absoluteFill, { top: insets.top }]}
                camZ={7.6} shadowY={-1.45} onFlick={() => setSpins((s) => s + 1)}
                cards={[{ face: faceFor(card), rest: [18, -28, -8], position: [0, -0.1, 0], flipped, spins, float: true, scale: 0.94, holo: look.bg === '#17171C' || look.bg === '#24242B' ? 0.55 : 0.35, delay: 0.2 }]} />
              <View style={[st.head, { top: 12 + insets.top }]}>
                <Tap style={S.iconBtnSolid} label="Back" onPress={back}><Back /></Tap>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Tap style={S.iconBtnSolid} label="Share" onPress={share}><ShareIcon /></Tap>
                  <Tap style={S.iconBtnSolid} scale={0.75} label={saved ? 'Unsave card' : 'Save card'} state={{ selected: saved }}
                    onPress={() => { app.toggleSaved(card.id); toast(saved ? 'Removed from saved' : 'Saved. Good taste.') }}>
                    <Animated.View key={String(saved)} entering={ZoomIn.springify().stiffness(600).damping(12)}>
                      <Bookmark size={18} filled={saved} color={saved ? C.acid : C.bone} />
                    </Animated.View>
                  </Tap>
                </View>
              </View>
              <View style={st.stageBtns}>
                <Tap onPress={() => setFlipped((f) => !f)} state={{ selected: flipped }} style={[st.stageBtn, { backgroundColor: C.ink }]}>
                  <Text style={[st.stageBtnText, { color: C.bone }]}>FLIP</Text>
                </Tap>
                <Tap onPress={() => setSpins((s) => s + 1)} style={[st.stageBtn, { borderWidth: 2, borderColor: look.ink }]}>
                  <Text style={[st.stageBtnText, { color: look.ink }]}>SPIN 360</Text>
                </Tap>
              </View>
            </View>
          </Animated.View>
        </View>

        <Rise i={2} style={{ paddingHorizontal: 20, paddingTop: 20 }}>
          <Text style={[S.muted, { fontSize: 13 }]}>
            {[card.bank_name, card.networks.join(' / ') || null, rw ? rw.currency.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()) : null].filter(Boolean).join(' · ')}
          </Text>
          <Text style={[S.display, { marginTop: 6, fontSize: 23, lineHeight: 28, letterSpacing: -0.8 }]}>{card.name}</Text>
          {banner && <Banner text={banner} />}
        </Rise>

        <View style={st.stats}>
          <Stat i={3} hot k="ON YOUR SPEND" v={value ? rupees(value.yearly) : '—'} s={value ? 'back per year' : 'rewards not stated'} />
          <Stat i={4} k="YEARLY FEE" v={fees.annual_inr == null ? '—' : rupees(fees.annual_inr)}
            s={fees.annual_inr == null ? 'not stated' : fees.annual_inr === 0 ? 'free, forever' : fees.joining_inr === fees.annual_inr ? '+ GST, joining same' : `joining ${rupees(fees.joining_inr)}`} />
          <Stat i={5} k="BEST RATE" v={best ? pct(best.value_pct) : '—'}
            s={best ? (best.category === 'base' ? 'on everything' : `on ${ruleWhere(best).split(/,| and /)[0]}`) : 'not stated'} />
          <Stat i={6} k="FOREX" v={pct(card.forex.markup_pct)} s={card.forex.markup_pct == null ? 'not stated' : 'extra abroad'} />
        </View>

        {earn.length > 0 && (
          <Section title="What you earn" aside={rw?.currency === 'cashback' ? 'CASHBACK · ₹1 = ₹1' : rw?.point_value_inr ? `1 POINT = ₹${rw.point_value_inr}` : undefined}>
            {earn.map((e, i) => (
              <Rise key={i} i={7 + i} style={st.earn}>
                <Text style={{ width: 62, fontFamily: F.display900, fontSize: 19, color: i === 0 ? C.acid : i === 1 ? C.ultra : C.bone }}>{pct(e.value_pct)}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 14, fontFamily: F.body700, color: C.bone }}>{categoryLabel(e.category)}</Text>
                  <Text style={[S.muted, { fontSize: 12, marginTop: 2 }]}>{ruleWhere(e)}</Text>
                </View>
                {e.cap_inr_month != null && <Text style={[S.mono, { fontSize: 11, textAlign: 'right' }]}>max {rupees(e.cap_inr_month)}/mo</Text>}
              </Rise>
            ))}
          </Section>
        )}

        <Section title="The good">
          {card.flags.green.length === 0 && <Text style={[S.muted, { fontSize: 14 }]}>Nothing stood out. That's a flag in itself.</Text>}
          {card.flags.green.map((f, i) => (
            <Rise key={i} i={8 + i} style={st.good}>
              <Check color={C.acid} />
              <Text style={{ flex: 1, fontSize: 15, fontFamily: F.body500, color: C.bone, lineHeight: 20 }}>{f.say}</Text>
            </Rise>
          ))}
        </Section>

        <Section title="The catch" aside={<Text style={{ color: C.flare }}>{card.flags.red.length} RED FLAG{card.flags.red.length === 1 ? '' : 'S'}</Text>}>
          {reds.length === 0 && <Text style={[S.muted, { fontSize: 14 }]}>No red flags found on this card.</Text>}
          {reds.map((f, i) => <RedFlag key={i} i={i} card={card} f={f} />)}
        </Section>

        <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 6 }}>
          <Tap role="link" onPress={() => Linking.openURL(card.url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[S.muted, { fontSize: 13, textDecorationLine: 'underline' }]}>Read the full terms on the bank's page</Text>
            <External color={C.muted} />
          </Tap>
          {card.data_quality.sources.includes('cardadvisor') && (
            <Text style={{ fontSize: 11, color: C.dim, fontFamily: F.body }}>Reward rates from CardAdvisor (CC BY 4.0).</Text>
          )}
        </View>
      </Screen>

      <Dock row delay={350}>
        <Tap onPress={compare} style={st.outlineBone}><Text style={{ fontFamily: F.display, fontSize: 14, color: C.bone }}>Compare</Text></Tap>
        <Cta center label="See alternatives" onPress={() => go('results')} style={{ flex: 1.4 }} />
      </Dock>
    </View>
  )
}

function Marquee({ word, color, reverse }: { word: string; color: string; reverse: boolean }) {
  const [w, setW] = useState(0)
  const x = useSharedValue(0)
  useEffect(() => {
    if (!w) return
    const half = w / 2
    x.value = reverse ? -half : 0
    x.value = withRepeat(withTiming(reverse ? 0 : -half, { duration: reverse ? 22000 : 18000, easing: Easing.linear }), -1, false)
  }, [w, reverse, x])
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  return (
    <Animated.View style={[{ flexDirection: 'row', alignSelf: 'flex-start' }, a]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {Array.from({ length: 6 }, (_, j) => (
        <Text key={j} style={{ fontFamily: F.display900, fontSize: 88, lineHeight: 84, color, letterSpacing: -4, paddingRight: 24 }}>{word}</Text>
      ))}
    </Animated.View>
  )
}

function Banner({ text }: { text: string }) {
  const x = useSharedValue(0)
  useEffect(() => {
    x.value = withDelay(500, withSequence(withTiming(-6, { duration: 80 }), withTiming(5, { duration: 100 }), withTiming(-3, { duration: 100 }), withTiming(0, { duration: 120 })))
  }, [x])
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  return (
    <Animated.View entering={FadeIn.delay(450)} style={[st.banner, a]}>
      <Info color={C.flare} />
      <Text style={{ flex: 1, color: C.flare, fontSize: 14, fontFamily: F.body700 }}>{text}</Text>
    </Animated.View>
  )
}

function Stat({ i, k, v, s, hot }: { i: number; k: string; v: string; s: string; hot?: boolean }) {
  return (
    <Rise i={i} style={[st.stat, hot && { backgroundColor: C.acid, borderColor: C.acid, transform: [{ rotate: '-1deg' }] }]}>
      <Text style={{ fontFamily: hot ? F.mono700 : F.mono, fontSize: 11, color: hot ? C.ink : C.muted, letterSpacing: 0.5 }}>{k}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: hot ? F.display900 : F.display, fontSize: 25, letterSpacing: -1, marginTop: 4, color: hot ? C.ink : C.bone }}>{v}</Text>
      <Text numberOfLines={1} style={{ fontSize: 12, fontFamily: hot ? F.body500 : F.body, color: hot ? C.ink : C.muted }}>{s}</Text>
    </Rise>
  )
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 26 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={S.h2}>{title}</Text>
        {aside != null && <Text style={[S.mono, { fontSize: 11 }]}>{aside}</Text>}
      </View>
      <View style={{ marginTop: 12, gap: 8 }}>{children}</View>
    </View>
  )
}

function RedFlag({ card, f, i }: { card: Card; f: Flag; i: number }) {
  const [open, setOpen] = useState(false)
  const sev = SEV[f.severity ?? 'low'] ?? SEV.low
  const rc = receiptFor(card, f)
  return (
    <Animated.View entering={FadeInDown.delay(100 + i * 60).springify().damping(30)} layout={LinearTransition.springify().damping(26)} style={st.red}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Warn color={C.flare} />
        <Text style={{ flex: 1, fontSize: 15, fontFamily: F.body500, color: C.bone, lineHeight: 20 }}>{f.say}</Text>
        <View style={{ backgroundColor: sev.chip, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 }}>
          <Text style={{ fontFamily: F.mono700, fontSize: 10, color: C.ink }}>{sev.label}</Text>
        </View>
      </View>
      <Tap onPress={() => setOpen((o) => !o)} state={{ expanded: open }}
        style={[st.receiptBtn, { borderColor: open ? C.acid : C.line }]}>
        <Text style={{ fontFamily: F.mono, fontSize: 11, color: open ? C.acid : C.muted }}>{open ? 'hide receipt' : 'show receipt'}</Text>
      </Tap>
      {open && (
        <Animated.View entering={FadeInDown.springify().damping(18)} exiting={FadeOut.duration(150)} style={st.receipt}>
          {rc.text ? <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.ink, lineHeight: 18 }}>“{rc.text}”</Text>
            : <Text style={{ fontFamily: F.body, fontSize: 13, color: C.ink }}>We worked this out from the card's data.</Text>}
          <Tap role="link" onPress={() => Linking.openURL(rc.url)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 8 }}>
            <Text style={{ color: C.ink, fontFamily: F.body700, fontSize: 12, flexShrink: 1 }}>Source: {rc.source}</Text>
            <External color={C.ink} />
          </Tap>
        </Animated.View>
      )}
    </Animated.View>
  )
}

const st = StyleSheet.create({
  head: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', zIndex: 2 },
  stageBtns: { position: 'absolute', bottom: 16, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 8, zIndex: 2 },
  stageBtn: { height: 34, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  stageBtnText: { fontFamily: F.mono700, fontSize: 11 },
  banner: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,138,61,0.12)', borderWidth: 1.5, borderColor: 'rgba(255,138,61,0.5)' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20, paddingTop: 16 },
  stat: { flexBasis: '45%', flexGrow: 1, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, padding: 14 },
  earn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  good: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 14, borderRadius: 16, backgroundColor: 'rgba(212,255,58,0.08)', borderWidth: 1.5, borderColor: 'rgba(212,255,58,0.35)' },
  red: { padding: 14, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, gap: 10 },
  receiptBtn: { alignSelf: 'flex-start', height: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderStyle: 'dashed', justifyContent: 'center' },
  receipt: { backgroundColor: C.bone, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, transform: [{ rotate: '-0.5deg' }] },
  outlineBone: { flex: 1, height: 56, borderRadius: 18, borderWidth: 1.5, borderColor: C.bone, alignItems: 'center', justifyContent: 'center' },
})
