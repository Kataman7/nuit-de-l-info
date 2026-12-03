import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { RoundedBox, Sparkles } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { CanvasTexture, DoubleSide, MeshStandardMaterial, SRGBColorSpace, type Group, type Mesh } from 'three'
import type { Tier } from '../../lib/quality'

// La salle des jeux en 3D : tapis rouge, roulette en laiton, piles de jetons, lustres et machines à sous au fond.
// Tout est dessiné en code (aucune image ni modèle à télécharger).

const GOLD = '#d6a84a'
const FELT = '#6e0b12'
const RED = '#b3121c'
const NOIR = '#151214'

type Props = { jetons: number; spinning: boolean; paused: boolean; tier: Tier; fete: number }

export default function Salle3D(props: Props) {
  return (
    <Garde>
      <Canvas
        className="cgi-3d"
        camera={{ position: [0, 1.55, 5], fov: 42 }}
        dpr={props.tier === 'high' ? [1, 1.75] : [1, 1.25]}
        frameloop={props.paused ? 'demand' : 'always'}
        gl={{ antialias: props.tier !== 'high', powerPreference: 'high-performance' }}
      >
        <Scene {...props} />
      </Canvas>
    </Garde>
  )
}

// Sans WebGL, la salle garde simplement son fond peint en CSS.
class Garde extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    return this.state.broken ? null : this.props.children
  }
}

function Scene({ jetons, spinning, paused, tier, fete }: Props) {
  return (
    <>
      <color attach="background" args={['#0b0405']} />
      <fog attach="fog" args={['#0b0405', 7, 19]} />
      <ambientLight intensity={0.25} color="#ffd9b0" />
      <spotLight position={[0, 6, 2.5]} angle={0.75} penumbra={0.9} intensity={60} color="#ffc98a" />
      <pointLight position={[0, 3.4, -4]} intensity={18} color="#ffd59a" distance={12} />

      <Table />
      <Roulette spinning={spinning} paused={paused} />
      <Jetons jetons={jetons} />
      {fete > 0 && !paused && <Pluie key={fete} />}
      <Cartes />
      <Lampe />
      <Fond />
      <Sparkles count={tier === 'high' ? 70 : 35} scale={[12, 4, 8]} position={[0, 2.4, -3]} size={2.4} speed={paused ? 0 : 0.25} color="#ffcf8a" />
      <Camera paused={paused} />
      {tier === 'high' && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.85} luminanceSmoothing={0.25} />
          <Vignette darkness={0.7} offset={0.2} />
        </EffectComposer>
      )}
    </>
  )
}

// À l'ouverture, la caméra plonge du fond de la salle jusqu'à la table ;
// ensuite elle suit doucement le pointeur, comme si l'on se penchait sur le tapis.
function Camera({ paused }: { paused: boolean }) {
  const t = useRef(paused ? 1 : 0)
  useFrame(({ camera, pointer }, delta) => {
    if (paused) {
      camera.position.set(0, 1.55, 5)
      camera.lookAt(0, 0.25, 0)
      return
    }
    t.current = Math.min(1, t.current + Math.min(delta, 0.05) / 1.8)
    const e = 1 - Math.pow(1 - t.current, 3)
    const x = pointer.x * 0.45 * e
    const y = 3.4 + (1.55 - 3.4) * e + pointer.y * 0.18 * e
    const z = 10 + (5 - 10) * e
    camera.position.x += (x - camera.position.x) * (t.current < 1 ? 1 : 0.04)
    camera.position.y += (y - camera.position.y) * (t.current < 1 ? 1 : 0.04)
    camera.position.z = z
    camera.lookAt(0, 0.25 + (1 - e) * 0.6, 0)
  })
  return null
}

// ---------- Textures peintes au canvas ----------

function useTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = w) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const g = canvas.getContext('2d')
    if (g) draw(g, w, h)
    const t = new CanvasTexture(canvas)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
    // Le dessin ne dépend que des constantes du module.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

const ORDRE = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]

function dessinerRoue(g: CanvasRenderingContext2D, w: number) {
  const c = w / 2
  const n = ORDRE.length
  g.fillStyle = '#2a120a'
  g.fillRect(0, 0, w, w)
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2
    const a1 = ((i + 1) / n) * Math.PI * 2
    g.beginPath()
    g.moveTo(c, c)
    g.arc(c, c, c * 0.98, a0, a1)
    g.closePath()
    g.fillStyle = ORDRE[i] === 0 ? '#0f7a3a' : i % 2 ? '#141012' : '#b3121c'
    g.fill()
    g.save()
    g.translate(c, c)
    g.rotate((a0 + a1) / 2 + Math.PI / 2)
    g.fillStyle = '#f6efe0'
    g.font = `bold ${w * 0.034}px Georgia, serif`
    g.textAlign = 'center'
    g.fillText(String(ORDRE[i]), 0, -c * 0.86)
    g.restore()
  }
  // Séparateurs en laiton et cuvette intérieure.
  g.strokeStyle = GOLD
  g.lineWidth = w * 0.006
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    g.beginPath()
    g.moveTo(c + Math.cos(a) * c * 0.62, c + Math.sin(a) * c * 0.62)
    g.lineTo(c + Math.cos(a) * c * 0.98, c + Math.sin(a) * c * 0.98)
    g.stroke()
  }
  const cone = g.createRadialGradient(c, c, 0, c, c, c * 0.62)
  cone.addColorStop(0, '#f3d27a')
  cone.addColorStop(0.35, '#a87a2c')
  cone.addColorStop(0.7, '#4a2410')
  cone.addColorStop(1, '#2a120a')
  g.beginPath()
  g.arc(c, c, c * 0.62, 0, Math.PI * 2)
  g.fillStyle = cone
  g.fill()
  g.lineWidth = w * 0.012
  g.beginPath()
  g.arc(c, c, c * 0.62, 0, Math.PI * 2)
  g.stroke()
}

function dessinerTapis(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = FELT
  g.fillRect(0, 0, w, h)
  // Grain du feutre.
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,120,120,0.05)'
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5)
  }
  // Tableau des mises, filets dorés.
  g.strokeStyle = 'rgba(230,190,110,0.85)'
  g.fillStyle = 'rgba(240,215,160,0.9)'
  g.lineWidth = 2
  const x0 = w * 0.3
  const y0 = h * 0.16
  const cw = (w * 0.62) / 12
  const ch = (h * 0.3) / 3
  g.strokeRect(x0 - cw, y0, cw, ch * 3)
  g.font = `${ch * 0.42}px Georgia, serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('0', x0 - cw / 2, y0 + ch * 1.5)
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 3; row++) {
      const n = col * 3 + (3 - row)
      g.strokeRect(x0 + col * cw, y0 + row * ch, cw, ch)
      g.fillStyle = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n) ? '#e8414a' : '#f0e6d2'
      g.fillText(String(n), x0 + col * cw + cw / 2, y0 + row * ch + ch / 2)
    }
  }
  g.fillStyle = 'rgba(240,215,160,0.9)'
  ;['1st 12', '2nd 12', '3rd 12'].forEach((t, i) => {
    g.strokeRect(x0 + i * cw * 4, y0 + ch * 3, cw * 4, ch * 0.8)
    g.fillText(t, x0 + i * cw * 4 + cw * 2, y0 + ch * 3.4)
  })
  // Devise de la Maison, en cursive dorée.
  g.font = `italic ${h * 0.07}px Georgia, serif`
  g.fillStyle = 'rgba(230,190,110,0.55)'
  g.fillText('La Maison s’adapte toujours', w * 0.5, h * 0.78)
}

function dessinerCarte(valeur: string, couleur: string, rouge: boolean) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = '#f7f1e3'
    g.beginPath()
    g.roundRect(0, 0, w, h, w * 0.08)
    g.fill()
    g.strokeStyle = GOLD
    g.lineWidth = w * 0.02
    g.beginPath()
    g.roundRect(w * 0.05, h * 0.035, w * 0.9, h * 0.93, w * 0.06)
    g.stroke()
    g.fillStyle = rouge ? '#b3121c' : '#141012'
    g.textAlign = 'center'
    g.font = `bold ${w * 0.2}px Georgia, serif`
    g.fillText(valeur, w * 0.17, h * 0.17)
    g.font = `${w * 0.16}px Georgia, serif`
    g.fillText(couleur, w * 0.17, h * 0.29)
    g.font = `${w * 0.55}px Georgia, serif`
    g.textBaseline = 'middle'
    g.fillText(couleur, w / 2, h * 0.55)
  }
}

// ---------- Les objets de la salle ----------

function Table() {
  const tapis = useTexture(dessinerTapis, 1024, 512)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -0.5]}>
        <planeGeometry args={[11, 5.5]} />
        <meshStandardMaterial map={tapis} roughness={0.95} />
      </mesh>
      {/* Bord matelassé en cuir. */}
      <RoundedBox args={[11.4, 0.28, 0.55]} radius={0.12} position={[0, 0.06, 2.35]}>
        <meshStandardMaterial color="#1c0c0a" roughness={0.45} metalness={0.1} />
      </RoundedBox>
      <mesh position={[0, 0.2, 2.1]}>
        <boxGeometry args={[11.2, 0.015, 0.03]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
      </mesh>
    </group>
  )
}

function Roulette({ spinning, paused }: { spinning: boolean; paused: boolean }) {
  const roue = useTexture(dessinerRoue, 1024)
  const plateau = useRef<Group>(null)
  const bille = useRef<Group>(null)
  const vitesse = useRef(0.35)
  const laiton = useMemo(() => new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.22 }), [])
  useEffect(() => () => laiton.dispose(), [laiton])

  useFrame((_, delta) => {
    if (paused) return
    const d = Math.min(delta, 0.05)
    vitesse.current += ((spinning ? 6 : 0.35) - vitesse.current) * (spinning ? 0.08 : 0.02)
    if (plateau.current) plateau.current.rotation.y += d * vitesse.current
    if (bille.current) bille.current.rotation.y -= d * vitesse.current * 1.6
  })

  return (
    <group position={[-2.05, 0, 0.75]} rotation-x={0.08}>
      {/* Cuve en bois verni, cerclée de laiton. */}
      <mesh position-y={0.13}>
        <cylinderGeometry args={[1.25, 1.32, 0.26, 64]} />
        <meshStandardMaterial color="#2a1009" roughness={0.3} metalness={0.2} />
      </mesh>
      <mesh position-y={0.26} rotation-x={Math.PI / 2} material={laiton}>
        <torusGeometry args={[1.25, 0.035, 12, 96]} />
      </mesh>
      <group ref={plateau} position-y={0.265}>
        <mesh rotation-x={-Math.PI / 2}>
          <circleGeometry args={[1.18, 96]} />
          <meshStandardMaterial map={roue} roughness={0.35} metalness={0.15} />
        </mesh>
        {/* Tourelle centrale et ses quatre bras. */}
        <mesh position-y={0.08} material={laiton}>
          <cylinderGeometry args={[0.07, 0.14, 0.16, 32]} />
        </mesh>
        <mesh position-y={0.22} material={laiton}>
          <coneGeometry args={[0.06, 0.18, 32]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-y={(i * Math.PI) / 2} position-y={0.14}>
            <mesh position-x={0.17} rotation-z={Math.PI / 2} material={laiton}>
              <cylinderGeometry args={[0.012, 0.012, 0.3, 8]} />
            </mesh>
            <mesh position-x={0.33} material={laiton}>
              <sphereGeometry args={[0.03, 16, 16]} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={bille} position-y={0.29}>
        <mesh position-x={1.02}>
          <sphereGeometry args={[0.035, 20, 20]} />
          <meshStandardMaterial color="#ffffff" roughness={0.1} metalness={0.1} />
        </mesh>
      </group>
    </group>
  )
}

function useJetonMaterials(couleur: string, liseré: string) {
  const tranche = useTexture(
    (g, w, h) => {
      g.fillStyle = couleur
      g.fillRect(0, 0, w, h)
      g.fillStyle = liseré
      for (let i = 0; i < 8; i++) g.fillRect((i / 8) * w, 0, w / 32, h)
    },
    256,
    16,
  )
  const dessus = useTexture((g, w) => {
    const c = w / 2
    g.fillStyle = couleur
    g.fillRect(0, 0, w, w)
    g.fillStyle = liseré
    for (let i = 0; i < 8; i++) {
      g.save()
      g.translate(c, c)
      g.rotate((i / 8) * Math.PI * 2)
      g.fillRect(-w * 0.05, -c, w * 0.1, w * 0.14)
      g.restore()
    }
    g.strokeStyle = liseré
    g.lineWidth = w * 0.025
    g.setLineDash([w * 0.03, w * 0.03])
    g.beginPath()
    g.arc(c, c, c * 0.62, 0, Math.PI * 2)
    g.stroke()
  }, 256)
  return useMemo(
    () => [
      new MeshStandardMaterial({ map: tranche, roughness: 0.45 }),
      new MeshStandardMaterial({ map: dessus, roughness: 0.4 }),
      new MeshStandardMaterial({ map: dessus, roughness: 0.4 }),
    ],
    [tranche, dessus],
  )
}

// Les piles grandissent avec vos jetons.
function Jetons({ jetons }: { jetons: number }) {
  const rouge = useJetonMaterials(RED, '#f6efe0')
  const noir = useJetonMaterials(NOIR, '#d6a84a')
  const or = useJetonMaterials('#c9a24a', '#fff4d6')
  const piles = useMemo(() => {
    const total = Math.round(Math.min(110, 22 + jetons * 0.6))
    const bases: [number, number, MeshStandardMaterial[]][] = [
      [1.45, 1.25, rouge],
      [1.95, 1.0, noir],
      [1.6, 0.7, or],
      [2.35, 1.35, rouge],
      [2.05, 0.45, noir],
    ]
    return bases.map(([x, z, mat], i) => ({ x, z, mat, n: Math.ceil(total / bases.length) - (i % 2) * 2 }))
  }, [jetons, rouge, noir, or])
  useEffect(() => () => [...rouge, ...noir, ...or].forEach((m) => m.dispose()), [rouge, noir, or])

  return (
    <group>
      {piles.map((p, i) =>
        Array.from({ length: Math.max(1, p.n) }, (_, k) => (
          <mesh
            key={`${i}-${k}`}
            position={[p.x + Math.sin(k * 1.7 + i) * 0.012, 0.024 + k * 0.046, p.z + Math.cos(k * 2.3 + i) * 0.012]}
            rotation-y={k * 0.6}
            material={p.mat}
          >
            <cylinderGeometry args={[0.2, 0.2, 0.044, 40]} />
          </mesh>
        )),
      )}
    </group>
  )
}

// Combinaison gagnée : une pluie de jetons tombe du plafond et rebondit sur le tapis.
function Pluie() {
  const rouge = useJetonMaterials(RED, '#f6efe0')
  const noir = useJetonMaterials(NOIR, '#d6a84a')
  const or = useJetonMaterials('#c9a24a', '#fff4d6')
  useEffect(() => () => [...rouge, ...noir, ...or].forEach((m) => m.dispose()), [rouge, noir, or])
  const chute = useMemo(
    () =>
      Array.from({ length: 48 }, (_, i) => ({
        x: (Math.random() - 0.5) * 6,
        z: Math.random() * 2.6 - 1.4,
        y: 3 + Math.random() * 4,
        vy: 0,
        rx: Math.random() * 6,
        rz: Math.random() * 6,
        spin: 4 + Math.random() * 8,
        mat: [rouge, noir, or][i % 3],
      })),
    [rouge, noir, or],
  )
  const refs = useRef<(Mesh | null)[]>([])
  const age = useRef(0)
  const groupe = useRef<Group>(null)

  useFrame((_, delta) => {
    const d = Math.min(delta, 0.05)
    age.current += d
    chute.forEach((c, i) => {
      c.vy -= 9.8 * d
      c.y += c.vy * d
      if (c.y < 0.03) {
        c.y = 0.03
        c.vy = Math.abs(c.vy) > 1 ? -c.vy * 0.35 : 0
        c.spin *= 0.5
        c.rx *= 0.6
        c.rz *= 0.6
      } else {
        c.rx += c.spin * d
        c.rz += c.spin * 0.6 * d
      }
      const mesh = refs.current[i]
      if (mesh) {
        mesh.position.set(c.x, c.y, c.z)
        mesh.rotation.set(c.y > 0.04 ? c.rx : 0, 0, c.y > 0.04 ? c.rz : 0)
      }
    })
    // Les jetons s'effacent au bout de quelques secondes.
    if (groupe.current) groupe.current.visible = age.current < 6
  })

  return (
    <group ref={groupe}>
      {chute.map((c, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[c.x, c.y, c.z]} material={c.mat}>
          <cylinderGeometry args={[0.2, 0.2, 0.044, 32]} />
        </mesh>
      ))}
    </group>
  )
}

function Cartes() {
  const as = useTexture(dessinerCarte('A', '♠', false), 256, 360)
  const roi = useTexture(dessinerCarte('K', '♥', true), 256, 360)
  return (
    <group position={[0.35, 0.012, 1.55]}>
      <mesh rotation={[-Math.PI / 2, 0, 0.25]}>
        <planeGeometry args={[0.5, 0.7]} />
        <meshStandardMaterial map={as} roughness={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -0.12]} position={[0.32, 0.004, 0.05]}>
        <planeGeometry args={[0.5, 0.7]} />
        <meshStandardMaterial map={roi} roughness={0.5} />
      </mesh>
    </group>
  )
}

// Lampe de table à abat-jour rouge, comme dans les salons privés.
function Lampe() {
  return (
    <group position={[2.95, 0, -1.3]}>
      <mesh position-y={0.04}>
        <cylinderGeometry args={[0.22, 0.26, 0.08, 32]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
      </mesh>
      <mesh position-y={0.7}>
        <cylinderGeometry args={[0.03, 0.03, 1.3, 12]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
      </mesh>
      <mesh position-y={1.45}>
        <cylinderGeometry args={[0.26, 0.45, 0.45, 32, 1, true]} />
        <meshStandardMaterial color="#9a1420" emissive="#ff4a2a" emissiveIntensity={0.9} side={DoubleSide} roughness={0.8} />
      </mesh>
      <pointLight position-y={1.3} intensity={6} color="#ff8a4a" distance={4} />
    </group>
  )
}

function Lustre({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const ref = useRef<Group>(null)
  const anneaux = [
    { r: 0.75, n: 18, y: 0 },
    { r: 0.55, n: 14, y: 0.22 },
    { r: 0.34, n: 10, y: 0.44 },
    { r: 0.5, n: 12, y: -0.25 },
  ]
  return (
    <group ref={ref} position={position} scale={scale}>
      {anneaux.map((a, i) => (
        <group key={i} position-y={a.y}>
          {Array.from({ length: a.n }, (_, k) => {
            const t = (k / a.n) * Math.PI * 2
            return (
              <mesh key={k} position={[Math.cos(t) * a.r, Math.sin(t * 3) * 0.03, Math.sin(t) * a.r]}>
                <sphereGeometry args={[0.035, 10, 10]} />
                <meshStandardMaterial color="#fff1c8" emissive="#ffd27a" emissiveIntensity={4} toneMapped={false} />
              </mesh>
            )
          })}
        </group>
      ))}
      <mesh position-y={-0.45}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshStandardMaterial color="#fff1c8" emissive="#ffd27a" emissiveIntensity={6} toneMapped={false} />
      </mesh>
    </group>
  )
}

function MachineASous({ x, z, teinte }: { x: number; z: number; teinte: string }) {
  const ecran = useRef<Mesh>(null)
  return (
    <group position={[x, SOL, z]}>
      <mesh position-y={0.8}>
        <boxGeometry args={[0.7, 1.6, 0.6]} />
        <meshStandardMaterial color="#1a1014" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh ref={ecran} position={[0, 1.15, 0.31]}>
        <planeGeometry args={[0.5, 0.45]} />
        <meshStandardMaterial color={teinte} emissive={teinte} emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.72, 0]}>
        <boxGeometry args={[0.72, 0.18, 0.62]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
    </group>
  )
}

// Le sol de la salle, plus bas que le tapis de notre table.
const SOL = -0.9

function TableVoisine({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, SOL, z]}>
      <mesh position-y={0.42}>
        <cylinderGeometry args={[0.18, 0.35, 0.84, 24]} />
        <meshStandardMaterial color="#1c0c0a" roughness={0.5} />
      </mesh>
      <mesh position-y={0.9}>
        <cylinderGeometry args={[1.3, 1.3, 0.12, 48]} />
        <meshStandardMaterial color={FELT} roughness={0.9} />
      </mesh>
      <mesh position-y={0.96} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.3, 0.05, 10, 64]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Fond() {
  return (
    <group>
      {/* Moquette et épaisseur de notre table. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, SOL, -4]}>
        <planeGeometry args={[40, 16]} />
        <meshStandardMaterial color="#2a0a0c" roughness={1} />
      </mesh>
      <mesh position={[0, -0.3, -0.5]}>
        <boxGeometry args={[11, 0.58, 5.5]} />
        <meshStandardMaterial color="#1c0c0a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 3, -9]}>
        <planeGeometry args={[40, 12]} />
        <meshStandardMaterial color="#1a0708" roughness={1} />
      </mesh>
      {/* Pilastres dorés. */}
      {[-6, -2.5, 2.5, 6].map((x) => (
        <mesh key={x} position={[x, 2.5, -8.8]}>
          <boxGeometry args={[0.25, 5, 0.2]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.35} emissive="#3a2000" />
        </mesh>
      ))}
      <Lustre position={[0.4, 2.35, -5.5]} />
      <Lustre position={[-4.6, 2.2, -7]} scale={0.7} />
      <Lustre position={[4.9, 2.25, -7.5]} scale={0.65} />
      <MachineASous x={-5.4} z={-4.6} teinte="#7a5cff" />
      <MachineASous x={-4.6} z={-4.8} teinte="#3a9bff" />
      <MachineASous x={-3.8} z={-5} teinte="#ff4fd8" />
      <MachineASous x={5.4} z={-5} teinte="#3a9bff" />
      <MachineASous x={6.2} z={-4.8} teinte="#ffb347" />
      {/* Tables voisines, dans la pénombre. */}
      <TableVoisine x={3.2} z={-5} />
      <TableVoisine x={-1.6} z={-6.5} />
    </group>
  )
}
