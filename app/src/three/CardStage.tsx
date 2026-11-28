import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { cardGeometry } from './geometry'
import { drawBack, drawFront, ensureFonts, type FaceSpec } from './faceTexture'
import { makeHoloMaterial } from './holo'

const TAU = Math.PI * 2
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Pointer position over the whole window, -1..1, shared by every stage. */
const pointer = { x: 0, y: 0 }
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
  }, { passive: true })
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return
    pointer.x = THREE.MathUtils.clamp(e.gamma / 30, -1, 1)
    pointer.y = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1)
  }, { passive: true })
}

interface Drag { active: boolean; x: number; y: number; vx: number; vy: number }

export interface RigSpec {
  face: FaceSpec
  /** resting rotation in degrees [x, y, z] */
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

const d2r = THREE.MathUtils.degToRad

function useFace(face: FaceSpec) {
  const key = JSON.stringify(face)
  const [fontsOk, setFontsOk] = useState(false)
  useEffect(() => { ensureFonts().then(() => setFontsOk(true)) }, [])
  const tex = useMemo(() => ({ front: drawFront(face), back: drawBack(face) }), [key, fontsOk]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { tex.front.dispose(); tex.back.dispose() }, [tex])
  return tex
}

function CardRig({ spec, drag }: { spec: RigSpec; drag: MutableRefObject<Drag> }) {
  const group = useRef<THREE.Group>(null!)
  const geo = cardGeometry()
  const tex = useFace(spec.face)
  const holo = useMemo(() => makeHoloMaterial(spec.holo ?? 0.4), [spec.holo])
  const rm = reduced()

  // rest angles are written like CSS rotateX/Y/Z (y-down, clockwise); three.js turns the other way
  const rest = (spec.rest ?? [12, -24, -7]).map((v) => -v) as [number, number, number]
  const pos = spec.position ?? [0, 0, 0]
  const enter = spec.enterFrom ?? [0, -0.4, -2]
  const s = useRef({
    born: -1,
    ry: d2r(rest[1]) + (rm ? 0 : Math.PI * 1.25),
    rx: d2r(rest[0]),
    rz: d2r(rest[2]),
    dragX: 0, dragY: 0,
    p: new THREE.Vector3(pos[0] + enter[0], pos[1] + enter[1], pos[2] + enter[2]),
    sc: rm ? 1 : 0.5,
  })

  useFrame((state, dt) => {
    const st = s.current
    const g = group.current
    const t = state.clock.elapsedTime
    if (st.born < 0) st.born = t
    const age = t - st.born - (spec.delay ?? 0)
    if (age < 0) { g.visible = false; return }
    g.visible = true
    dt = Math.min(dt, 1 / 30)
    const d = drag.current

    // drag + inertia, settling on the nearest full turn so the front ends up facing you
    if (d.active) {
      st.dragY += d.vx; st.dragX += d.vy
      d.vx = 0; d.vy = 0
    } else {
      const homeY = Math.round(st.dragY / TAU) * TAU
      st.dragY = THREE.MathUtils.damp(st.dragY, homeY, 3.2, dt)
      st.dragX = THREE.MathUtils.damp(st.dragX, 0, 4, dt)
    }

    const sway = spec.float && !rm ? Math.sin(t * 0.7) * 0.12 : 0
    const tY = d2r(rest[1]) + (spec.flipped ? Math.PI : 0) + (spec.spins ?? 0) * TAU + st.dragY + sway + pointer.x * 0.22
    const tX = d2r(rest[0]) + THREE.MathUtils.clamp(st.dragX, -0.9, 0.9) - pointer.y * 0.14
    const lam = d.active ? 18 : 4.2
    st.ry = THREE.MathUtils.damp(st.ry, tY, lam, dt)
    st.rx = THREE.MathUtils.damp(st.rx, tX, lam, dt)
    st.rz = THREE.MathUtils.damp(st.rz, d2r(rest[2]), 4, dt)
    g.rotation.set(st.rx, st.ry, st.rz)

    st.p.lerp(new THREE.Vector3(pos[0], pos[1] + (spec.float && !rm ? Math.sin(t * 1.3) * 0.07 : 0), pos[2]), 1 - Math.exp(-5 * dt))
    g.position.copy(st.p)
    st.sc = THREE.MathUtils.damp(st.sc, spec.scale ?? 1, 5, dt)
    g.scale.setScalar(st.sc)
    holo.uniforms.uTime.value = t
  })

  return (
    <group ref={group}>
      <mesh geometry={geo.edge}>
        <meshPhysicalMaterial color="#000000" emissive={spec.face.look.bg} emissiveIntensity={0.7} roughness={0.35} metalness={0.2} clearcoat={1} />
      </mesh>
      {/* colour comes from the emissive map so the palette stays exact; clearcoat adds the moving gloss */}
      <mesh geometry={geo.front}>
        <meshPhysicalMaterial color="#000000" emissive="#ffffff" emissiveMap={tex.front} emissiveIntensity={0.96}
          roughness={0.5} metalness={0} clearcoat={1} clearcoatRoughness={0.22} />
      </mesh>
      <mesh geometry={geo.front} material={holo} renderOrder={2} />
      <mesh geometry={geo.back}>
        <meshPhysicalMaterial color="#000000" emissive="#ffffff" emissiveMap={tex.back} emissiveIntensity={0.92} roughness={0.6} clearcoat={0.6} clearcoatRoughness={0.3} />
      </mesh>
    </group>
  )
}

interface StageProps {
  cards: RigSpec[]
  camZ?: number
  shadowY?: number
  className?: string
  style?: CSSProperties
  label: string
  /** fired when a drag ends with a fast flick */
  onFlick?: () => void
}

export function CardStage({ cards, camZ = 7.2, shadowY = -1.45, className, style, label, onFlick }: StageProps) {
  const drag = useRef<Drag>({ active: false, x: 0, y: 0, vx: 0, vy: 0 })
  const last = useRef({ x: 0, t: 0, speed: 0 })

  const onDown = (e: React.PointerEvent) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current.active = true
    drag.current.x = e.clientX; drag.current.y = e.clientY
    last.current = { x: e.clientX, t: performance.now(), speed: 0 }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d.active) return
    d.vx += (e.clientX - d.x) * 0.012
    d.vy += (e.clientY - d.y) * 0.008
    d.x = e.clientX; d.y = e.clientY
    const now = performance.now()
    last.current.speed = (e.clientX - last.current.x) / Math.max(1, now - last.current.t)
    last.current.x = e.clientX; last.current.t = now
  }
  const onUp = () => {
    drag.current.active = false
    if (Math.abs(last.current.speed) > 1.2) onFlick?.()
  }

  return (
    <div
      className={className}
      style={{ touchAction: 'pan-y', cursor: 'grab', ...style }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      role="img"
      aria-label={label}
    >
      <Canvas flat dpr={[1, 2]} camera={{ position: [0, 0, camZ], fov: 30 }} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 4, 5]} intensity={1.2} />
        <directionalLight position={[-4, -2, 3]} intensity={0.5} color="#A98BFF" />
        <Environment resolution={256} frames={1} environmentIntensity={0.35}>
          <Lightformer form="rect" intensity={1.6} position={[0, 4, 3]} rotation-x={Math.PI / 3} scale={[8, 0.6, 1]} color="#ffffff" />
          <Lightformer form="rect" intensity={2.4} position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color="#A98BFF" />
          <Lightformer form="rect" intensity={2} position={[5, -1, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} color="#D4FF3A" />
        </Environment>
        {cards.map((c, i) => <CardRig key={i} spec={c} drag={drag} />)}
        <ContactShadows position={[0, shadowY, 0]} opacity={0.75} scale={9} blur={2.6} far={3.2} color="#000000" />
      </Canvas>
    </div>
  )
}
