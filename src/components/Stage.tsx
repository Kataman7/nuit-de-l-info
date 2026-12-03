import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, StatsGl } from '@react-three/drei'
import { DPR, debug, useQuality } from '../lib/quality'

// Toile 3D commune à toutes les scènes :
// - densité de pixels plafonnée, qualité qui baisse si les FPS chutent ;
// - rendu à la demande en "low" ou en pause, arrêt complet quand la scène sort de l'écran.
export default function Stage({ children }: { children: ReactNode }) {
  const tier = useQuality((s) => s.tier)
  const paused = useQuality((s) => s.paused)
  const stepDown = useQuality((s) => s.stepDown)
  const stepUp = useQuality((s) => s.stepUp)
  // L'antialiasing se choisit à la création du contexte WebGL : on le fige au premier rendu.
  const [antialias] = useState(tier !== 'low')

  const wrapper = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(true)
  useEffect(() => {
    const el = wrapper.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const frameloop = !onScreen ? 'never' : paused || tier === 'low' ? 'demand' : 'always'

  return (
    <div ref={wrapper} className="absolute inset-0">
      <Canvas
        aria-hidden
        dpr={DPR[tier]}
        frameloop={frameloop}
        gl={{ antialias, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0.6, 7], fov: 35 }}
      >
        <PerformanceMonitor onDecline={stepDown} onIncline={stepUp} flipflops={3} />
        {children}
        {debug && <StatsGl />}
      </Canvas>
    </div>
  )
}
