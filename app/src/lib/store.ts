import { create } from 'zustand'
import type { Spend, SortMode } from './rank'

export type Screen = 'home' | 'spend' | 'results' | 'detail' | 'compare' | 'saved'

const DEPTH: Record<Screen, number> = { home: 0, saved: 0, spend: 1, results: 2, compare: 3, detail: 4 }

interface NavState { screen: Screen; cardId: string | null }

interface State extends NavState {
  dir: 1 | -1
  spend: Spend
  /** categories shown as tiles on the spend screen, in order */
  tiles: string[]
  focus: string
  sort: SortMode
  lifetimeFree: boolean
  canApplyOnly: boolean
  saved: string[]
  pair: [string | null, string | null]
  go: (screen: Screen, cardId?: string | null) => void
  back: () => void
  setSpend: (key: string, v: number) => void
  addTile: (key: string) => void
  setFocus: (key: string) => void
  set: (p: Partial<Pick<State, 'sort' | 'lifetimeFree' | 'canApplyOnly'>>) => void
  toggleSaved: (id: string) => void
  setPair: (pair: [string | null, string | null]) => void
}

const loadSaved = (): string[] => {
  try { return JSON.parse(localStorage.getItem('cc.saved') ?? '[]') } catch { return [] }
}

export const useApp = create<State>((set, get) => ({
  screen: 'home',
  cardId: null,
  dir: 1,
  spend: { food_delivery: 4000, online_shopping: 3000, upi: 2000, utilities: 1500, fuel: 0, travel: 0, grocery: 0 },
  tiles: ['food_delivery', 'online_shopping', 'upi', 'utilities', 'fuel', 'travel', 'grocery'],
  focus: 'food_delivery',
  sort: 'value',
  lifetimeFree: false,
  canApplyOnly: true,
  saved: loadSaved(),
  pair: [null, null],

  go: (screen, cardId = null) => {
    const cur = get()
    if (cur.screen === screen && cur.cardId === cardId) return
    history.pushState({ screen, cardId } satisfies NavState, '')
    set({ screen, cardId, dir: DEPTH[screen] >= DEPTH[cur.screen] ? 1 : -1 })
    window.scrollTo({ top: 0 })
  },
  back: () => history.back(),
  setSpend: (key, v) => set((s) => ({ spend: { ...s.spend, [key]: v } })),
  addTile: (key) =>
    set((s) => ({
      tiles: s.tiles.includes(key) ? s.tiles : [...s.tiles, key],
      spend: { ...s.spend, [key]: s.spend[key] || 1000 },
    })),
  setFocus: (key) =>
    set((s) => {
      // make sure the focused category is on the board and has some spend
      const tiles = s.tiles.includes(key) ? s.tiles : [key, ...s.tiles]
      return { focus: key, tiles, spend: { ...s.spend, [key]: s.spend[key] || 4000 } }
    }),
  set: (p) => set(p),
  toggleSaved: (id) =>
    set((s) => {
      const saved = s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [...s.saved, id]
      localStorage.setItem('cc.saved', JSON.stringify(saved))
      return { saved }
    }),
  setPair: (pair) => set({ pair }),
}))

// Browser back/forward
if (typeof window !== 'undefined') {
  history.replaceState({ screen: 'home', cardId: null } satisfies NavState, '')
  window.addEventListener('popstate', (e) => {
    const st = (e.state ?? { screen: 'home', cardId: null }) as NavState
    const cur = useApp.getState()
    useApp.setState({ ...st, dir: DEPTH[st.screen] >= DEPTH[cur.screen] ? 1 : -1 })
  })
}
