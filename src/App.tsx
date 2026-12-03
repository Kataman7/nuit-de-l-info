import { lazy, Suspense } from 'react'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import Musee from './features/musee/Musee'

// Deux pages d'atelier, hors du parcours du visiteur :
// /?planche  toutes les sculptures côte à côte ; /?demo  la démo technique du starter.
const Planche = lazy(() => import('./features/musee/scene/Planche'))
const DemoPage = lazy(() => import('./scenes/demo/DemoPage'))
// Défi CGI : la table de la Maison (adaptations d'accessibilité distribuées par un croupier IA), chargée en différé.
const MaisonCasino = lazy(() => import('./features/cgi/MaisonCasino'))

const params = new URLSearchParams(window.location.search)

export default function App() {
  const page = params.has('planche') ? (
    <Suspense fallback={null}>
      <Planche />
    </Suspense>
  ) : params.has('demo') ? (
    <Suspense fallback={null}>
      <DemoPage />
    </Suspense>
  ) : (
    <>
      <Musee />
      <Suspense fallback={null}>
        <MaisonCasino />
      </Suspense>
    </>
  )

  return (
    // LazyMotion + m : seules les fonctions d'animation utilisées sont embarquées.
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{page}</MotionConfig>
    </LazyMotion>
  )
}
