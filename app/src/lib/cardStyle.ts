import type { Card } from './data'

export interface CardLook {
  bg: string
  ink: string
  accent: string
}

const PALETTE: CardLook[] = [
  { bg: '#A98BFF', ink: '#0B0B0E', accent: '#0B0B0E' },
  { bg: '#5CE1FF', ink: '#0B0B0E', accent: '#0B0B0E' },
  { bg: '#6C8BFF', ink: '#0B0B0E', accent: '#0B0B0E' },
  { bg: '#D4FF3A', ink: '#0B0B0E', accent: '#0B0B0E' },
  { bg: '#FF5CA8', ink: '#0B0B0E', accent: '#0B0B0E' },
  { bg: '#24242B', ink: '#F4F2EC', accent: '#D4FF3A' },
  { bg: '#F4F2EC', ink: '#0B0B0E', accent: '#0B0B0E' },
  { bg: '#FF8A3D', ink: '#0B0B0E', accent: '#0B0B0E' },
]

// Loose brand hints so familiar cards feel right; everything else hashes into the palette.
const HINTS: [RegExp, CardLook][] = [
  [/swiggy.*bl(a)?ck|magnus|infinia|reserve|elite|black/i, { bg: '#17171C', ink: '#F4F2EC', accent: '#FF8A3D' }],
  [/swiggy|ornge|orange/i, { bg: '#FF8A3D', ink: '#0B0B0E', accent: '#0B0B0E' }],
  [/flipkart/i, { bg: '#6C8BFF', ink: '#0B0B0E', accent: '#0B0B0E' }],
  [/\bace\b/i, { bg: '#5CE1FF', ink: '#0B0B0E', accent: '#0B0B0E' }],
  [/airtel|coral|ruby/i, { bg: '#FF5CA8', ink: '#0B0B0E', accent: '#0B0B0E' }],
  [/amazon/i, { bg: '#24242B', ink: '#F4F2EC', accent: '#FF8A3D' }],
  [/tata neu/i, { bg: '#A98BFF', ink: '#0B0B0E', accent: '#0B0B0E' }],
]

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export function lookFor(card: Card | null): CardLook {
  if (!card) return PALETTE[0]
  for (const [re, look] of HINTS) if (re.test(card.name)) return look
  return PALETTE[hash(card.id) % PALETTE.length]
}

/** A big word for backgrounds: the card's most distinctive token. */
export function heroWord(card: Card) {
  const stop = /^(the|credit|card|bank|sbi|hdfc|icici|axis|of)$/i
  const w = card.name.split(/\s+/).find((t) => !stop.test(t) && t.length > 2) ?? card.bank
  return w.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase()
}
