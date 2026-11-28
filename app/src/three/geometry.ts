import * as THREE from 'three'

export const CARD_W = 3.2
export const CARD_H = CARD_W / 1.586
const R = 0.2
const DEPTH = 0.035

function shape() {
  const s = new THREE.Shape()
  const w = CARD_W / 2, h = CARD_H / 2
  s.moveTo(-w + R, -h)
  s.lineTo(w - R, -h); s.quadraticCurveTo(w, -h, w, -h + R)
  s.lineTo(w, h - R); s.quadraticCurveTo(w, h, w - R, h)
  s.lineTo(-w + R, h); s.quadraticCurveTo(-w, h, -w, h - R)
  s.lineTo(-w, -h + R); s.quadraticCurveTo(-w, -h, -w + R, -h)
  return s
}

function remapUV(g: THREE.BufferGeometry) {
  const pos = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / CARD_W + 0.5
    uv.setXY(i, u, pos.getY(i) / CARD_H + 0.5)
  }
  uv.needsUpdate = true
}

let cache: { front: THREE.BufferGeometry; back: THREE.BufferGeometry; edge: THREE.BufferGeometry } | null = null

/** Front face, back face (turned to face -z) and the rounded edge. */
export function cardGeometry() {
  if (cache) return cache
  const s = shape()
  const front = new THREE.ShapeGeometry(s, 24)
  remapUV(front)
  front.translate(0, 0, DEPTH / 2 + 0.0005)

  const back = new THREE.ShapeGeometry(s, 24)
  remapUV(back)
  back.rotateY(Math.PI)
  back.translate(0, 0, -DEPTH / 2 - 0.0005)

  const edge = new THREE.ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false, curveSegments: 24 })
  edge.translate(0, 0, -DEPTH / 2)
  cache = { front, back, edge }
  return cache
}
