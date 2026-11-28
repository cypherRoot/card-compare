import { router } from 'expo-router'
import Storage from 'expo-sqlite/kv-store'
import { create } from 'zustand'
import type { SortMode, Spend } from './rank'

export type Screen = 'home' | 'spend' | 'results' | 'detail' | 'compare' | 'saved'

const PATH: Record<Screen, string> = {
  home: '/', spend: '/spend', results: '/results', detail: '/detail', compare: '/compare', saved: '/saved',
}
/** Tab-like screens replace each other instead of stacking up. */
const TABS = new Set<Screen>(['home', 'results', 'compare', 'saved'])

interface State {
  spend: Spend
  /** categories shown as tiles on the spend screen, in order */
  tiles: string[]
  focus: string
  sort: SortMode
  lifetimeFree: boolean
  canApplyOnly: boolean
  saved: string[]
  pair: [string | null, string | null]
  setSpend: (key: string, v: number) => void
  addTile: (key: string) => void
  setFocus: (key: string) => void
  set: (p: Partial<Pick<State, 'sort' | 'lifetimeFree' | 'canApplyOnly'>>) => void
  toggleSaved: (id: string) => void
  setPair: (pair: [string | null, string | null]) => void
}

const SAVED_KEY = 'cc.saved'
const loadSaved = (): string[] => {
  try { return JSON.parse(Storage.getItemSync(SAVED_KEY) ?? '[]') } catch { return [] }
}

export const useApp = create<State>((set) => ({
  spend: { food_delivery: 4000, online_shopping: 3000, upi: 2000, utilities: 1500, fuel: 0, travel: 0, grocery: 0 },
  tiles: ['food_delivery', 'online_shopping', 'upi', 'utilities', 'fuel', 'travel', 'grocery'],
  focus: 'food_delivery',
  sort: 'value',
  lifetimeFree: false,
  canApplyOnly: true,
  saved: loadSaved(),
  pair: [null, null],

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
      Storage.setItem(SAVED_KEY, JSON.stringify(saved)).catch(() => undefined)
      return { saved }
    }),
  setPair: (pair) => set({ pair }),
}))

export function go(screen: Screen, cardId?: string | null) {
  const pathname = PATH[screen]
  const params = cardId ? { id: cardId } : undefined
  if (screen === 'home') { router.dismissTo('/'); return }
  if (TABS.has(screen)) router.navigate({ pathname, params } as never)
  else router.push({ pathname, params } as never)
}

export function back() {
  if (router.canGoBack()) router.back()
  else router.replace('/')
}
