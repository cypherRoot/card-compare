import { StyleSheet } from 'react-native'

export const C = {
  ink: '#0B0B0E',
  ink2: '#121216',
  surface: '#17171C',
  line: '#2E2E37',
  bone: '#F4F2EC',
  muted: '#A3A1AD',
  dim: '#6E6C78',
  acid: '#D4FF3A',
  ultra: '#A98BFF',
  flare: '#FF8A3D',
  cyan: '#5CE1FF',
}

/** Font family names match the .ttf file names embedded by the expo-font plugin. */
export const F = {
  display500: 'Unbounded_500Medium',
  display: 'Unbounded_700Bold',
  display900: 'Unbounded_900Black',
  body: 'SpaceGrotesk_400Regular',
  body500: 'SpaceGrotesk_500Medium',
  body700: 'SpaceGrotesk_700Bold',
  mono: 'JetBrainsMono_500Medium',
  mono700: 'JetBrainsMono_700Bold',
}

export const NAV_H = 64

export const S = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ink },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  wordmark: { fontFamily: F.display900, fontSize: 18, letterSpacing: -0.5, color: C.bone },
  h1: { fontFamily: F.display, fontSize: 30, lineHeight: 34, letterSpacing: -1, color: C.bone },
  h1sm: { fontFamily: F.display, fontSize: 27, lineHeight: 31, letterSpacing: -1, color: C.bone },
  h2: { fontFamily: F.display, fontSize: 19, letterSpacing: -0.5, color: C.bone },
  display: { fontFamily: F.display, color: C.bone, letterSpacing: -0.5 },
  mono: { fontFamily: F.mono, color: C.muted },
  eyebrow: { fontFamily: F.mono, fontSize: 12, color: C.muted, letterSpacing: 0.5, textTransform: 'uppercase' },
  body: { fontFamily: F.body, color: C.bone, fontSize: 15 },
  muted: { fontFamily: F.body, color: C.muted },
  accent: { color: C.acid },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  iconBtnSolid: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: 20, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center' },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  pillGood: { backgroundColor: 'rgba(212,255,58,0.12)', borderColor: 'rgba(212,255,58,0.4)' },
  pillBad: { backgroundColor: 'rgba(255,138,61,0.12)', borderColor: 'rgba(255,138,61,0.4)' },
  pillText: { fontFamily: F.body700, fontSize: 12 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
})
