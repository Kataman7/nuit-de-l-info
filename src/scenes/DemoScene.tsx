import { lazy, Suspense, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Float, Lightformer } from '@react-three/drei'
import { useControls } from 'leva'
import type { Mesh } from 'three'
import { useQuality } from '../lib/quality'

// Le décor s'affiche d'abord ; la physique et le post-traitement arrivent ensuite, selon le niveau.
const Pebbles = lazy(() => import('./demo/Pebbles'))
const Effects = lazy(() => import('./demo/Effects'))

// Scène de démonstration : elle prouve que Drei, Rapier, le post-traitement et Leva tournent ensemble.
// À remplacer pendant la nuit.
export default function DemoScene() {
  const tier = useQuality((s) => s.tier)
  const paused = useQuality((s) => s.paused)
  const { color, roughness, light } = useControls('Matière', {
    color: '#ff5a1f',
    roughness: { value: 0.25, min: 0, max: 1 },
    light: { value: 1, min: 0, max: 3 },
  })
  const pebbles = tier === 'high' ? 24 : 10
  // 3D responsive : la caméra garde son angle vertical, donc on réduit l'objet quand l'écran est étroit.
  const viewportWidth = useThree((s) => s.viewport.width)
  const fit = Math.min(1, viewportWidth / 5)

  return (
    <>
      <color attach="background" args={['#0d0d10']} />
      {/* Éclairage studio procédural : aucune image HDR à télécharger. */}
      <Environment resolution={256} environmentIntensity={light}>
        <Lightformer form="rect" intensity={4} position={[0, 5, -2]} scale={[10, 2, 1]} />
        <Lightformer form="ring" intensity={2} position={[-4, 1, 2]} scale={3} />
        <Lightformer form="rect" intensity={1.5} position={[4, -1, 3]} rotation-y={-Math.PI / 3} scale={[3, 6, 1]} />
      </Environment>

      <Float scale={fit} speed={paused ? 0 : 1.5} rotationIntensity={0.4} floatIntensity={0.6}>
        <Knot color={color} roughness={roughness} paused={paused} />
      </Float>

      {/* Ombre de contact : recalculée à chaque image seulement en qualité haute, sinon une seule fois. */}
      <ContactShadows position={[0, -1.6, 0]} opacity={0.55} scale={12} blur={2.4} far={4} frames={tier === 'high' ? Infinity : 1} />

      <Suspense fallback={null}>
        {tier !== 'low' && <Pebbles key={pebbles} count={pebbles} />}
        {tier === 'high' && <Effects />}
      </Suspense>
    </>
  )
}

function Knot({ color, roughness, paused }: { color: string; roughness: number; paused: boolean }) {
  const ref = useRef<Mesh>(null)
  useFrame((_, delta) => {
    if (ref.current && !paused) ref.current.rotation.y += delta * 0.25
  })
  return (
    <mesh ref={ref}>
      <torusKnotGeometry args={[0.9, 0.28, 220, 32]} />
      <meshPhysicalMaterial color={color} roughness={roughness} metalness={0.1} clearcoat={1} clearcoatRoughness={0.1} />
    </mesh>
  )
}
