import { useFocusEffect } from 'expo-router'
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl'
import { DeviceMotion } from 'expo-sensors'
import { useCallback, useEffect, useRef } from 'react'
import { AccessibilityInfo, View, type StyleProp, type ViewStyle } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import * as THREE from 'three'
import { cardGeometry, CARD_W } from './geometry'
import { drawBack, drawFront, ensureFonts, shadowTexture, type FaceSpec } from './faceTexture'
import { makeHoloMaterial } from './holo'

const TAU = Math.PI * 2
const d2r = THREE.MathUtils.degToRad
const clamp = THREE.MathUtils.clamp
const damp = THREE.MathUtils.damp

let reduced = false
AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduced = v }).catch(() => undefined)

/* ---------- device tilt, shared by every stage (-1..1) ---------- */
const tilt = { x: 0, y: 0 }
let tiltUsers = 0
let tiltSub: { remove: () => void } | null = null
function useTilt() {
  useEffect(() => {
    tiltUsers++
    if (!tiltSub) {
      DeviceMotion.isAvailableAsync().then((ok) => {
        if (!ok || tiltSub || tiltUsers === 0) return
        DeviceMotion.setUpdateInterval(50)
        tiltSub = DeviceMotion.addListener(({ rotation }) => {
          if (!rotation) return
          // radians: gamma = left/right roll, beta = front/back pitch (~0.8 when held upright-ish)
          tilt.x = clamp(rotation.gamma / 0.5, -1, 1)
          tilt.y = clamp((rotation.beta - 0.8) / 0.5, -1, 1)
        })
      }).catch(() => undefined)
    }
    return () => {
      tiltUsers--
      if (tiltUsers === 0 && tiltSub) { tiltSub.remove(); tiltSub = null; tilt.x = 0; tilt.y = 0 }
    }
  }, [])
}

export interface RigSpec {
  face: FaceSpec
  /** resting rotation in degrees [x, y, z] (CSS-style: y-down, clockwise) */
  rest?: [number, number, number]
  position?: [number, number, number]
  scale?: number
  /** where the card flies in from on mount */
  enterFrom?: [number, number, number]
  flipped?: boolean
  spins?: number
  float?: boolean
  holo?: number
  /** delay in seconds before the entry animation starts */
  delay?: number
}

interface Drag { active: boolean; vx: number; vy: number }

interface Rig {
  group: THREE.Group
  shadow: THREE.Mesh
  faceKey: string
  front: THREE.MeshPhysicalMaterial
  back: THREE.MeshPhysicalMaterial
  edge: THREE.MeshPhysicalMaterial
  holo: THREE.ShaderMaterial
  st: { born: number; ry: number; rx: number; rz: number; dragX: number; dragY: number; p: THREE.Vector3; sc: number }
}

function applyFace(rig: Rig, face: FaceSpec) {
  const key = JSON.stringify(face)
  if (rig.faceKey === key) return
  rig.faceKey = key
  rig.front.emissiveMap?.dispose()
  rig.back.emissiveMap?.dispose()
  rig.front.emissiveMap = drawFront(face)
  rig.back.emissiveMap = drawBack(face)
  rig.edge.emissive.set(face.look.bg)
  rig.front.needsUpdate = true
  rig.back.needsUpdate = true
}

function makeRig(spec: RigSpec, scene: THREE.Scene, shadowTex: THREE.Texture, shadowY: number): Rig {
  const geo = cardGeometry()
  const group = new THREE.Group()
  // colour comes from the emissive map so the palette stays exact; clearcoat adds the moving gloss
  const edge = new THREE.MeshPhysicalMaterial({ color: '#000000', emissive: spec.face.look.bg, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.2, clearcoat: 1 })
  const front = new THREE.MeshPhysicalMaterial({ color: '#000000', emissive: '#ffffff', emissiveIntensity: 0.96, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.22 })
  const back = new THREE.MeshPhysicalMaterial({ color: '#000000', emissive: '#ffffff', emissiveIntensity: 0.92, roughness: 0.6, clearcoat: 0.6, clearcoatRoughness: 0.3 })
  const holo = makeHoloMaterial(spec.holo ?? 0.4)
  group.add(new THREE.Mesh(geo.edge, edge))
  group.add(new THREE.Mesh(geo.front, front))
  const holoMesh = new THREE.Mesh(geo.front, holo)
  holoMesh.renderOrder = 2
  group.add(holoMesh)
  group.add(new THREE.Mesh(geo.back, back))
  group.visible = false
  scene.add(group)

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W * 1.25, CARD_W * 0.55),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = shadowY
  shadow.visible = false
  scene.add(shadow)

  const rest = (spec.rest ?? [12, -24, -7]).map((v) => -v)
  const pos = spec.position ?? [0, 0, 0]
  const enter = spec.enterFrom ?? [0, -0.4, -2]
  const rig: Rig = {
    group, shadow, faceKey: '', front, back, edge, holo,
    st: {
      born: -1,
      ry: d2r(rest[1]) + (reduced ? 0 : Math.PI * 1.25),
      rx: d2r(rest[0]),
      rz: d2r(rest[2]),
      dragX: 0, dragY: 0,
      p: new THREE.Vector3(pos[0] + enter[0], pos[1] + enter[1], pos[2] + enter[2]),
      sc: reduced ? 1 : 0.5,
    },
  }
  applyFace(rig, spec.face)
  return rig
}

const target = new THREE.Vector3()

function stepRig(rig: Rig, spec: RigSpec, drag: Drag, t: number, dt: number, shadowY: number) {
  const st = rig.st
  const g = rig.group
  if (st.born < 0) st.born = t
  const age = t - st.born - (spec.delay ?? 0)
  if (age < 0) { g.visible = false; rig.shadow.visible = false; return }
  g.visible = true
  rig.shadow.visible = true

  // drag + inertia, settling on the nearest full turn so the front ends up facing you
  if (drag.active) {
    st.dragY += drag.vx; st.dragX += drag.vy
  } else {
    const homeY = Math.round(st.dragY / TAU) * TAU
    st.dragY = damp(st.dragY, homeY, 3.2, dt)
    st.dragX = damp(st.dragX, 0, 4, dt)
  }

  const rest = (spec.rest ?? [12, -24, -7]).map((v) => -v)
  const pos = spec.position ?? [0, 0, 0]
  const sway = spec.float && !reduced ? Math.sin(t * 0.7) * 0.12 : 0
  const tY = d2r(rest[1]) + (spec.flipped ? Math.PI : 0) + (spec.spins ?? 0) * TAU + st.dragY + sway + tilt.x * 0.3
  const tX = d2r(rest[0]) + clamp(st.dragX, -0.9, 0.9) - tilt.y * 0.18
  const lam = drag.active ? 18 : 4.2
  st.ry = damp(st.ry, tY, lam, dt)
  st.rx = damp(st.rx, tX, lam, dt)
  st.rz = damp(st.rz, d2r(rest[2]), 4, dt)
  g.rotation.set(st.rx, st.ry, st.rz)

  const bob = spec.float && !reduced ? Math.sin(t * 1.3) * 0.07 : 0
  st.p.lerp(target.set(pos[0], pos[1] + bob, pos[2]), 1 - Math.exp(-5 * dt))
  g.position.copy(st.p)
  st.sc = damp(st.sc, spec.scale ?? 1, 5, dt)
  g.scale.setScalar(st.sc)
  rig.holo.uniforms.uTime.value = t

  // shadow follows the card and fades as it lifts
  const lift = st.p.y - shadowY
  rig.shadow.position.set(st.p.x, shadowY, st.p.z)
  rig.shadow.scale.setScalar(st.sc * (0.85 + lift * 0.08))
  ;(rig.shadow.material as THREE.MeshBasicMaterial).opacity = clamp(0.95 - lift * 0.18, 0.25, 0.8)
}

interface StageProps {
  cards: RigSpec[]
  camZ?: number
  shadowY?: number
  style?: StyleProp<ViewStyle>
  label: string
  /** fired when a drag ends with a fast flick */
  onFlick?: () => void
}

export function CardStage({ cards, camZ = 7.2, shadowY = -1.45, style, label, onFlick }: StageProps) {
  const specs = useRef(cards)
  specs.current = cards
  const drag = useRef<Drag>({ active: false, vx: 0, vy: 0 })
  const active = useRef(true)
  const flick = useRef(onFlick)
  flick.current = onFlick
  const raf = useRef<number | null>(null)
  const kick = useRef<(() => void) | null>(null)
  useTilt()

  // pause rendering while the screen is in the background of the stack
  useFocusEffect(useCallback(() => {
    active.current = true
    kick.current?.()
    return () => { active.current = false }
  }, []))
  useEffect(() => () => { active.current = false; if (raf.current != null) cancelAnimationFrame(raf.current) }, [])

  const onContextCreate = useCallback(async (gl: ExpoWebGLRenderingContext) => {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
    const canvas = {
      width: w, height: h, clientWidth: w, clientHeight: h, style: {},
      addEventListener: () => {}, removeEventListener: () => {}, getContext: () => gl,
    }
    const renderer = new THREE.WebGLRenderer({ canvas: canvas as never, context: gl as never, antialias: true, alpha: true })
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 100)
    camera.position.set(0, 0, camZ)
    scene.add(new THREE.AmbientLight(0xffffff, 0.9))
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 5); scene.add(key)
    const rim = new THREE.DirectionalLight('#A98BFF', 1.1); rim.position.set(-4, -2, 3); scene.add(rim)
    const lime = new THREE.DirectionalLight('#D4FF3A', 0.6); lime.position.set(5, -1, 2); scene.add(lime)

    await ensureFonts()
    const shadowTex = shadowTexture()
    let rigs = specs.current.map((s) => makeRig(s, scene, shadowTex, shadowY))
    const clock = new THREE.Clock()

    const frame = () => {
      raf.current = null
      if (!active.current) return
      const dt = Math.min(clock.getDelta(), 1 / 30)
      const t = clock.elapsedTime
      const cur = specs.current
      if (cur.length !== rigs.length) {
        rigs.forEach((r) => { scene.remove(r.group); scene.remove(r.shadow) })
        rigs = cur.map((s) => makeRig(s, scene, shadowTex, shadowY))
      }
      rigs.forEach((r, i) => { applyFace(r, cur[i].face); stepRig(r, cur[i], drag.current, t, dt, shadowY) })
      drag.current.vx = 0; drag.current.vy = 0
      renderer.render(scene, camera)
      gl.endFrameEXP()
      raf.current = requestAnimationFrame(frame)
    }
    kick.current = () => { if (raf.current == null && active.current) { clock.getDelta(); raf.current = requestAnimationFrame(frame) } }
    kick.current()
  }, [camZ, shadowY])

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-8, 8])
    .failOffsetY([-14, 14])
    .onStart(() => { drag.current.active = true })
    .onChange((e) => {
      drag.current.vx += e.changeX * 0.012
      drag.current.vy += e.changeY * 0.008
    })
    .onFinalize((e) => {
      drag.current.active = false
      if (Math.abs(e.velocityX) > 1200) flick.current?.()
    })

  return (
    <GestureDetector gesture={pan}>
      <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
        <GLView style={{ flex: 1 }} onContextCreate={onContextCreate} />
      </View>
    </GestureDetector>
  )
}
