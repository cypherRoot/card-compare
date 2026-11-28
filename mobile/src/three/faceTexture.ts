import { AlphaType, ColorType, PaintStyle, Skia, StrokeCap, TileMode, type SkCanvas, type SkFont, type SkTypeface } from '@shopify/react-native-skia'
import { Asset } from 'expo-asset'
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

/* ---------- fonts: Skia needs its own typefaces, loaded from the bundled .ttf files ---------- */

let faces: { display: SkTypeface | null; mono: SkTypeface | null; monoMed: SkTypeface | null } | null = null
let fontsReady: Promise<void> | null = null

async function loadFace(mod: number) {
  try {
    const asset = Asset.fromModule(mod)
    await asset.downloadAsync()
    const data = await Skia.Data.fromURI(asset.localUri ?? asset.uri)
    return Skia.Typeface.MakeFreeTypeFaceFromData(data)
  } catch {
    return null
  }
}

export function ensureFonts() {
  fontsReady ??= (async () => {
    const [display, mono, monoMed] = await Promise.all([
      loadFace(require('@expo-google-fonts/unbounded/900Black/Unbounded_900Black.ttf')),
      loadFace(require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf')),
      loadFace(require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf')),
    ])
    faces = { display, mono, monoMed }
  })()
  return fontsReady
}

const font = (tf: SkTypeface | null | undefined, size: number): SkFont => Skia.Font(tf ?? undefined, size)
const widthOf = (f: SkFont, text: string) => f.measureText(text).width

/* ---------- drawing helpers ---------- */

function paint(color: string, alpha = 1) {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  if (alpha !== 1) p.setAlphaf(alpha)
  return p
}

function stroke(color: string, width: number, alpha = 1) {
  const p = paint(color, alpha)
  p.setStyle(PaintStyle.Stroke)
  p.setStrokeWidth(width)
  p.setStrokeCap(StrokeCap.Round)
  return p
}

function rrect(x: number, y: number, w: number, h: number, r: number) {
  return Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r)
}

function wrapTitle(title: string, maxW: number): { lines: string[]; f: SkFont; size: number } {
  for (let size = 76; size >= 34; size -= 4) {
    const f = font(faces?.display, size)
    const words = title.split(/\s+/)
    const lines: string[] = []
    let line = ''
    for (const w of words) {
      const t = line ? `${line} ${w}` : w
      if (widthOf(f, t) > maxW && line) { lines.push(line); line = w } else line = t
    }
    if (line) lines.push(line)
    if (lines.length <= 2 && lines.every((l) => widthOf(f, l) <= maxW)) return { lines, f, size }
  }
  let size = 34
  let f = font(faces?.display, size)
  while (widthOf(f, title) > maxW && size > 20) { size -= 2; f = font(faces?.display, size) }
  return { lines: [title], f, size }
}

function textRight(c: SkCanvas, text: string, right: number, y: number, p: ReturnType<typeof paint>, f: SkFont) {
  c.drawText(text, right - widthOf(f, text), y, p, f)
}

/* ---------- faces ---------- */

function drawFrontOn(c: SkCanvas, spec: FaceSpec) {
  const { bg, ink, accent } = spec.look
  c.drawColor(Skia.Color(bg))

  // subtle diagonal stripes for texture
  const st = stroke(ink, 18, 0.06)
  for (let x = -H; x < W; x += 64) c.drawLine(x, H, x + H, 0, st)

  // chip
  const pad = 64
  const chip = paint('#F3ECCD')
  chip.setShader(Skia.Shader.MakeLinearGradient({ x: pad, y: pad }, { x: pad + 140, y: pad + 104 },
    [Skia.Color('#F3ECCD'), Skia.Color('#CFC49A')], null, TileMode.Clamp))
  c.drawRRect(rrect(pad, pad, 140, 104, 20), chip)
  const chipLine = stroke('#000000', 3, 0.25)
  c.drawLine(pad + 46, pad, pad + 46, pad + 104, chipLine)
  c.drawLine(pad + 94, pad, pad + 94, pad + 104, chipLine)
  c.drawLine(pad, pad + 52, pad + 140, pad + 52, chipLine)

  // contactless
  const cl = stroke(ink, 7, 0.7)
  const deg = 180 / Math.PI
  for (let i = 0; i < 3; i++) {
    const r = 18 + i * 16
    c.drawArc(Skia.XYWHRect(pad + 190 - r, pad + 52 - r, r * 2, r * 2), -0.8 * deg, 1.6 * deg, false, cl)
  }

  // bank label (top-right; y is the baseline)
  const bankFont = font(faces?.mono, 34)
  textRight(c, spec.bank.toUpperCase(), W - pad, pad + 4 + 30, paint(accent), bankFont)

  // title
  const titleColor = spec.mystery ? ink : accent === ink ? ink : accent
  const maxW = W - pad * 2 - (spec.network ? 200 : 0)
  const { lines, f, size } = wrapTitle(spec.title, maxW)
  const tp = paint(titleColor)
  lines.forEach((l, i) => c.drawText(l, pad, H - pad - (lines.length - 1 - i) * size * 1.05, tp, f))

  if (spec.network) textRight(c, spec.network, W - pad, H - pad, paint(ink, 0.65), font(faces?.mono, 30))
}

function drawBackOn(c: SkCanvas, spec: FaceSpec) {
  const { bg, ink } = spec.look
  c.drawColor(Skia.Color(bg))
  c.drawRect(Skia.XYWHRect(0, 70, W, 120), paint('#0B0B0E'))
  // signature strip
  c.drawRect(Skia.XYWHRect(64, 250, 600, 90), paint('#F4F2EC'))
  const hatch = paint('#0B0B0E', 0.15)
  for (let x = 64; x < 664; x += 24) c.drawRect(Skia.XYWHRect(x, 250, 12, 90), hatch)
  c.drawText('•••', 700, 310, paint('#0B0B0E'), font(faces?.mono, 40))
  c.drawText('card/compare · every number has a receipt', 64, H - 64, paint(ink, 0.75), font(faces?.monoMed, 28))
}

/** Render with Skia on the CPU, then hand the pixels to three.js (rows flipped: GL's v=0 is the bottom). */
function toTexture(draw: (c: SkCanvas) => void): THREE.Texture {
  const surface = Skia.Surface.Make(W, H)
  let data: Uint8Array | null = null
  if (surface) {
    draw(surface.getCanvas())
    surface.flush()
    const px = surface.makeImageSnapshot().readPixels(0, 0, {
      width: W, height: H, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Premul,
    })
    if (px instanceof Uint8Array) {
      data = new Uint8Array(px.length)
      const row = W * 4
      for (let y = 0; y < H; y++) data.set(px.subarray(y * row, (y + 1) * row), (H - 1 - y) * row)
    }
  }
  if (!data) data = new Uint8Array(W * H * 4).fill(200)
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export const drawFront = (spec: FaceSpec) => toTexture((c) => drawFrontOn(c, spec))
export const drawBack = (spec: FaceSpec) => toTexture((c) => drawBackOn(c, spec))

/** Soft round shadow for under the card (replaces drei's ContactShadows). */
export function shadowTexture() {
  const S = 128
  const data = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x / (S - 1)) * 2 - 1, dy = (y / (S - 1)) * 2 - 1
    const d = Math.min(1, Math.sqrt(dx * dx + dy * dy))
    const a = Math.pow(1 - d, 2.2)
    data.set([0, 0, 0, Math.round(a * 255)], (y * S + x) * 4)
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat)
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
