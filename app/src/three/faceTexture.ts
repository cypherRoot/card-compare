import * as THREE from 'three'
import type { CardLook } from '../lib/cardStyle'

export interface FaceSpec {
  look: CardLook
  title: string        // big name on the card
  bank: string         // top-right label
  network?: string     // bottom-right
  mystery?: boolean
}

const W = 1024
const H = Math.round(W / 1.586)

let fontsReady: Promise<unknown> | null = null
export function ensureFonts() {
  fontsReady ??= Promise.all([
    document.fonts.load('900 64px Unbounded'),
    document.fonts.load('700 32px "JetBrains Mono"'),
  ]).catch(() => undefined)
  return fontsReady
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight = 900, family = 'Unbounded') {
  let s = size
  do {
    ctx.font = `${weight} ${s}px ${family}`
    if (ctx.measureText(text).width <= maxW) break
    s -= 2
  } while (s > 20)
  return s
}

function wrapTitle(ctx: CanvasRenderingContext2D, title: string, maxW: number): { lines: string[]; size: number } {
  for (let size = 76; size >= 34; size -= 4) {
    ctx.font = `900 ${size}px Unbounded`
    const words = title.split(/\s+/)
    const lines: string[] = []
    let line = ''
    for (const w of words) {
      const t = line ? `${line} ${w}` : w
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w } else line = t
    }
    if (line) lines.push(line)
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size }
  }
  return { lines: [title], size: fitText(ctx, title, maxW, 34) }
}

export function drawFront(spec: FaceSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')!
  const { bg, ink, accent } = spec.look
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // subtle diagonal stripes for texture
  ctx.save()
  ctx.globalAlpha = 0.06
  ctx.strokeStyle = ink
  ctx.lineWidth = 18
  for (let x = -H; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke() }
  ctx.restore()

  // chip
  const pad = 64
  const chipGrad = ctx.createLinearGradient(pad, pad, pad + 140, pad + 104)
  chipGrad.addColorStop(0, '#F3ECCD'); chipGrad.addColorStop(1, '#CFC49A')
  ctx.fillStyle = chipGrad
  roundRect(ctx, pad, pad, 140, 104, 20); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(pad + 46, pad); ctx.lineTo(pad + 46, pad + 104)
  ctx.moveTo(pad + 94, pad); ctx.lineTo(pad + 94, pad + 104)
  ctx.moveTo(pad, pad + 52); ctx.lineTo(pad + 140, pad + 52)
  ctx.stroke()

  // contactless
  ctx.strokeStyle = ink; ctx.globalAlpha = 0.7; ctx.lineWidth = 7; ctx.lineCap = 'round'
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(pad + 190, pad + 52, 18 + i * 16, -0.8, 0.8); ctx.stroke() }
  ctx.globalAlpha = 1

  // bank label
  ctx.fillStyle = accent
  ctx.font = '700 34px "JetBrains Mono"'
  ctx.textAlign = 'right'; ctx.textBaseline = 'top'
  ctx.fillText(spec.bank.toUpperCase(), W - pad, pad + 4)

  // title
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = spec.mystery ? ink : accent === ink ? ink : accent
  const maxW = W - pad * 2 - (spec.network ? 200 : 0)
  const { lines, size } = wrapTitle(ctx, spec.title, maxW)
  ctx.font = `900 ${size}px Unbounded`
  lines.forEach((l, i) => ctx.fillText(l, pad, H - pad - (lines.length - 1 - i) * size * 1.05))

  if (spec.network) {
    ctx.font = '700 30px "JetBrains Mono"'
    ctx.fillStyle = ink; ctx.globalAlpha = 0.65
    ctx.textAlign = 'right'
    ctx.fillText(spec.network, W - pad, H - pad)
    ctx.globalAlpha = 1
  }
  return finish(c)
}

export function drawBack(spec: FaceSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')!
  const { bg, ink } = spec.look
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#0B0B0E'
  ctx.fillRect(0, 70, W, 120)
  // signature strip
  ctx.fillStyle = '#F4F2EC'
  ctx.fillRect(64, 250, 600, 90)
  ctx.fillStyle = 'rgba(11,11,14,0.15)'
  for (let x = 64; x < 664; x += 24) ctx.fillRect(x, 250, 12, 90)
  ctx.fillStyle = '#0B0B0E'
  ctx.font = '700 40px "JetBrains Mono"'
  ctx.textBaseline = 'middle'
  ctx.fillText('•••', 700, 295)
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.75
  ctx.font = '500 28px "JetBrains Mono"'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('card/compare · every number has a receipt', 64, H - 64)
  ctx.globalAlpha = 1
  return finish(c)
}

function finish(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
