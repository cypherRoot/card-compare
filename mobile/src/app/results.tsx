import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated'
import { Chip } from '../components/Chip'
import { CountUp } from '../components/CountUp'
import { Dots } from '../components/Dots'
import { Back, Bookmark, Pencil } from '../components/Icons'
import { MiniCard } from '../components/MiniCard'
import { Pills } from '../components/Pills'
import { Rise, Screen } from '../components/Screen'
import { Tap } from '../components/Tap'
import { toast } from '../components/Toast'
import { categoryLabel } from '../lib/data'
import { rupees, shortName } from '../lib/format'
import { go, useApp } from '../lib/store'
import { C, F, S } from '../lib/theme'
import { faceFor, pillsFor, ruleShort, useRanking } from '../lib/view'
import { CardStage } from '../three/CardStage'

export default function Results() {
  const app = useApp()
  const { ranked, unpriced, top, total, active, earnOnTop } = useRanking()
  const [limit, setLimit] = useState(10)
  const hero = ranked[0]
  const rows = ranked.slice(1, limit)
  const topLabel = top ? (top === 'utilities' ? 'Bills' : categoryLabel(top)) : 'Spend'

  const compare = (id: string) => {
    const other = app.pair[0] && app.pair[0] !== id ? app.pair[0] : ranked.find((r) => r.card.id !== id)?.card.id ?? null
    app.setPair([id, other])
    go('compare')
  }
  const save = (id: string) => {
    const was = app.saved.includes(id)
    app.toggleSaved(id)
    toast(was ? 'Removed from saved' : 'Saved. Good taste.')
  }
  const heroSaved = hero ? app.saved.includes(hero.card.id) : false
  const pills = hero ? pillsFor(hero, top) : null

  return (
    <Screen>
      <Rise i={0} style={S.topbar}>
        <Tap style={S.iconBtn} label="Back" onPress={() => go('spend')}><Back /></Tap>
        <Tap onPress={() => go('spend')} style={st.spendPill} label="Edit spend">
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.acid }} />
          <Text numberOfLines={1} style={{ color: C.bone, fontFamily: F.body500, fontSize: 13, flexShrink: 1 }}>
            {active > 1 ? `${topLabel} +${active - 1}` : topLabel} · {rupees(total)}/mo
          </Text>
          <Pencil />
        </Tap>
      </Rise>

      <Rise i={1} style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        <Text style={S.eyebrow}>{earnOnTop} cards pay back on {topLabel}</Text>
        <Text style={[S.h1sm, { marginTop: 6 }]}>Your top <Text style={S.accent}>matches</Text></Text>
      </Rise>

      <Rise i={2} style={{ paddingTop: 14 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          <Chip sm light label="Best value" on={app.sort === 'value'} onPress={() => app.set({ sort: 'value' })} />
          <Chip sm light label="Low fee" on={app.sort === 'fee'} onPress={() => app.set({ sort: 'fee' })} />
          <Chip sm light label="Fewest red flags" on={app.sort === 'flags'} onPress={() => app.set({ sort: 'flags' })} />
          <Chip sm label="Lifetime free" on={app.lifetimeFree} onPress={() => app.set({ lifetimeFree: !app.lifetimeFree })} />
          <Chip sm label="Can apply now" on={app.canApplyOnly} onPress={() => app.set({ canApplyOnly: !app.canApplyOnly })} />
        </ScrollView>
      </Rise>

      {!hero && (
        <Rise i={3} style={[S.panel, { marginHorizontal: 20, marginTop: 18, padding: 22 }]}>
          <Text style={S.h2}>Nothing matches.</Text>
          <Text style={[S.muted, { marginTop: 8, lineHeight: 21 }]}>Loosen a filter or add some spend. We only rank cards whose rewards we can actually price.</Text>
        </Rise>
      )}

      {hero && pills && (
        <Rise i={3} key={hero.card.id} style={[S.panel, { marginHorizontal: 20, marginTop: 18, borderRadius: 28, overflow: 'hidden' }]}>
          <View style={{ height: 200, backgroundColor: C.ink2 }}>
            <Dots />
            <CardStage label={`${hero.card.name}, in 3D`} style={StyleSheet.absoluteFill} camZ={6.6} shadowY={-1.2}
              cards={[{ face: faceFor(hero.card), rest: [16, 22, 5], float: true, scale: 1 }]} />
            <Animated.View entering={ZoomIn.delay(350).springify().stiffness(420).damping(12)} style={st.rank}>
              <Text style={{ fontFamily: F.display900, fontSize: 20, color: C.ink }}>#1</Text>
            </Animated.View>
            <Tap scale={0.8} label={heroSaved ? 'Unsave card' : 'Save card'} state={{ selected: heroSaved }} onPress={() => save(hero.card.id)}
              style={[S.iconBtnSolid, { position: 'absolute', top: 14, right: 14 }]}>
              <Bookmark size={18} filled={heroSaved} color={heroSaved ? C.acid : C.bone} />
            </Tap>
          </View>
          <View style={{ padding: 18, gap: 12 }}>
            <View>
              <Text style={[S.muted, { fontSize: 13 }]}>{hero.card.bank_name}</Text>
              <Text style={{ marginTop: 2, fontSize: 20, fontFamily: F.body700, color: C.bone, letterSpacing: -0.3 }}>{hero.card.name}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <View>
                <Text style={[S.mono, { fontSize: 11, letterSpacing: 0.5 }]}>YOU GET BACK / YEAR</Text>
                <CountUp value={hero.yearly} style={{ fontFamily: F.display900, fontSize: 38, letterSpacing: -1.5, color: C.acid, lineHeight: 44 }} />
              </View>
              <Text style={[S.muted, { textAlign: 'right', fontSize: 13, lineHeight: 18 }]}>
                {hero.card.fees.annual_inr ? `${rupees(hero.net)} after\nthe ${rupees(hero.card.fees.annual_inr)} fee` : 'no yearly\nfee to pay'}
              </Text>
            </View>
            <Pills good={pills.good} bad={pills.bad} delay={500} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Tap style={[st.btn, { backgroundColor: C.acid }]} onPress={() => go('detail', hero.card.id)}>
                <Text style={[st.btnText, { color: C.ink }]}>See the tea</Text>
              </Tap>
              <Tap style={[st.btn, { borderWidth: 1.5, borderColor: C.line }]} onPress={() => compare(hero.card.id)}>
                <Text style={st.btnText}>+ Compare</Text>
              </Tap>
            </View>
          </View>
        </Rise>
      )}

      <View style={{ paddingHorizontal: 20, paddingTop: 22, gap: 10 }}>
        {rows.map((r, i) => {
          const part = r.parts.find((p) => p.key === top) ?? r.parts[0]
          return (
            <Animated.View key={r.card.id} layout={LinearTransition.springify().damping(32)}
              entering={FadeInDown.delay(Math.min(i, 8) * 40 + 200).springify().stiffness(380).damping(32)}>
              <Tap style={S.rowCard} scale={0.98} onPress={() => go('detail', r.card.id)} label={r.card.name}>
                <Text style={{ fontFamily: F.display, fontSize: 14, color: C.muted, width: 24, textAlign: 'center' }}>{i + 2}</Text>
                <MiniCard card={r.card} delay={i * 400} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ fontSize: 15, fontFamily: F.body700, color: C.bone }}>{shortName(r.card.name)}</Text>
                  <Text numberOfLines={1} style={[S.muted, { fontSize: 12, marginTop: 2 }]}>
                    {part?.rule ? ruleShort(part.rule, false) : '—'}{r.card.fees.annual_inr != null ? ` · ${r.card.fees.annual_inr ? rupees(r.card.fees.annual_inr) + ' fee' : 'no fee'}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[S.display, { fontSize: 15 }]}>{rupees(r.yearly)}</Text>
                  <Text style={[S.muted, { fontSize: 11 }]}>/year</Text>
                </View>
              </Tap>
            </Animated.View>
          )
        })}
        {ranked.length > limit && (
          <Tap style={st.more} onPress={() => setLimit((l) => l + 10)}>
            <Text style={st.btnText}>Show {Math.min(10, ranked.length - limit)} more</Text>
          </Tap>
        )}
        <Text style={[S.muted, { marginTop: 6, marginHorizontal: 4, fontSize: 12, lineHeight: 17 }]}>
          Assumes {rupees(total)} a month across {active} {active === 1 ? 'category' : 'categories'}, all on each card's partner app where it has one. Caps applied. {app.sort === 'value' ? "Ranked by what you keep after the yearly fee; cards that cost more than they pay back are left out." : 'Big number is before fees.'}
          {unpriced.length > 0 && ` ${unpriced.length} more cards don't state their rewards clearly, so we can't price them yet.`}
        </Text>
      </View>
    </Screen>
  )
}

const st = StyleSheet.create({
  spendPill: { height: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  rank: { position: 'absolute', top: 14, left: 14, width: 52, height: 52, borderRadius: 26, backgroundColor: C.acid, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-10deg' }] },
  btn: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: F.body700, fontSize: 15, color: C.bone },
  more: { height: 48, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
})
