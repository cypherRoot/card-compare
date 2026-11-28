import type { Card } from '../lib/data'
import { lookFor } from '../lib/cardStyle'

export function MiniCard({ card }: { card: Card }) {
  return <div className="mini-card" style={{ background: lookFor(card).bg }} aria-hidden="true" />
}
