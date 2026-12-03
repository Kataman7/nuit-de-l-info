import { useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { prefersReducedMotion } from '../lib/quality'

gsap.registerPlugin(SplitText, useGSAP)

// Titre qui monte lettre par lettre. SplitText garde le texte lisible par les lecteurs d'écran.
export default function SplitTitle({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useGSAP(
    () => {
      if (prefersReducedMotion || !ref.current) return
      const split = SplitText.create(ref.current, { type: 'words,chars', mask: 'words' })
      gsap.from(split.chars, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.025 })
      return () => split.revert()
    },
    { scope: ref },
  )
  return (
    <h1 ref={ref} className={className}>
      {children}
    </h1>
  )
}
