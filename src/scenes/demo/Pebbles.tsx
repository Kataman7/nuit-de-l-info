import { useMemo } from 'react'
import { CuboidCollider, InstancedRigidBodies, Physics, type InstancedRigidBodyProps } from '@react-three/rapier'

// Chunk séparé : le moteur physique (WASM, ~2 Mo brut) se télécharge après l'affichage de la scène.
// Toutes les billes partagent un seul InstancedMesh : un seul appel de dessin, quel que soit leur nombre.
export default function Pebbles({ count }: { count: number }) {
  const instances = useMemo<InstancedRigidBodyProps[]>(
    () =>
      Array.from({ length: count }, (_, i) => {
        const side = i % 2 === 0 ? 1 : -1
        return {
          key: i,
          position: [side * (1.5 + Math.random()), 2 + i * 0.3, (Math.random() - 0.5) * 1.5],
        }
      }),
    [count],
  )
  return (
    <Physics>
      <InstancedRigidBodies instances={instances} colliders="ball" restitution={0.4}>
        <instancedMesh args={[undefined, undefined, count]}>
          <sphereGeometry args={[0.18, 24, 24]} />
          <meshStandardMaterial color="#f2efe9" roughness={0.6} />
        </instancedMesh>
      </InstancedRigidBodies>
      <CuboidCollider position={[0, -1.7, 0]} args={[8, 0.1, 8]} />
    </Physics>
  )
}
