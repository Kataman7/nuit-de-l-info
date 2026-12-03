import { lazy, Suspense } from 'react'
import { domAnimation, LazyMotion, m, MotionConfig } from 'motion/react'
import { ReactLenis } from 'lenis/react'
import ErrorBoundary from './components/ErrorBoundary'
import SplitTitle from './components/SplitTitle'
import { isTouch, prefersReducedMotion, useQuality } from './lib/quality'

// Le code three.js est dans un chunk séparé, chargé après le texte : la page s'affiche tout de suite.
const Hero3D = lazy(() => import('./scenes/Hero3D'))
// Défi CGI : la table de la Maison (adaptations d'accessibilité distribuées par un croupier IA), chargée en différé.
const MaisonCasino = lazy(() => import('./features/cgi/MaisonCasino'))

export default function App() {
  const tier = useQuality((s) => s.tier)
  const paused = useQuality((s) => s.paused)
  const togglePaused = useQuality((s) => s.togglePaused)
  const poster = <div className="poster absolute inset-0" />

  const page = (
    // LazyMotion + m : seules les fonctions d'animation utilisées sont embarquées.
    <LazyMotion features={domAnimation} strict>
    <MotionConfig reducedMotion="user">
    <main>
      <section className="relative h-svh overflow-hidden bg-ink">
        <div className="absolute inset-0">
          <ErrorBoundary fallback={poster}>
            <Suspense fallback={poster}>
              <Hero3D />
            </Suspense>
          </ErrorBoundary>
        </div>
        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end p-6 md:p-12">
          <p className="font-mono text-sm tracking-widest uppercase opacity-70">Nuit de l'Info 2026 · starter</p>
          <SplitTitle className="mt-3 max-w-4xl text-5xl leading-[0.95] font-semibold md:text-8xl">
            Le site est la scène.
          </SplitTitle>
          <m.a
            href="#guide"
            className="pointer-events-auto mt-8 inline-flex w-fit rounded-full bg-paper px-6 py-3 font-medium text-ink"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            Lire le guide
          </m.a>
          <button
            type="button"
            onClick={togglePaused}
            aria-pressed={paused}
            className="pointer-events-auto mt-4 w-fit font-mono text-sm underline underline-offset-4 opacity-80 hover:opacity-100"
          >
            {paused ? 'Relancer les animations' : 'Mettre les animations en pause'}
          </button>
        </div>
      </section>

      <section id="guide" className="mx-auto max-w-3xl space-y-6 px-6 py-24 text-lg leading-relaxed">
        <h2 className="text-3xl font-semibold">Ce starter vérifie la chaîne</h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>React Three Fiber + Drei : scène, éclairage procédural, ombre de contact.</li>
          <li>Rapier : les billes tombent (physique WebAssembly).</li>
          <li>Post-traitement : bloom et vignette, en qualité haute seulement.</li>
          <li>GSAP SplitText : le titre. Motion : le bouton. Lenis : le défilement doux.</li>
          <li>Leva : les curseurs de réglage, avec ?debug dans l'URL.</li>
        </ul>
        <p>
          Qualité actuelle : <strong>{tier}</strong>. Force un niveau avec <code>?tier=low</code>, <code>?tier=medium</code> ou <code>?tier=high</code>.
        </p>
      </section>
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <MaisonCasino />
        </Suspense>
      </ErrorBoundary>
    </main>
    </MotionConfig>
    </LazyMotion>
  )

  // Défilement doux seulement à la souris, et jamais si l'utilisateur a demandé moins d'animations.
  return !prefersReducedMotion && !isTouch ? <ReactLenis root>{page}</ReactLenis> : page
}
