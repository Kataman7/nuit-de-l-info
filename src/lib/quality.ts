import { create } from 'zustand'

// Qualité adaptative : un seul monde, trois niveaux de rendu.
// ?tier=low|medium|high force un niveau (démo éco-conception, tests), ?debug affiche Leva et les stats.

export type Tier = 'low' | 'medium' | 'high'
const ORDER: Tier[] = ['low', 'medium', 'high']

const params = new URLSearchParams(window.location.search)

export const debug = params.has('debug')
export const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const isTouch = window.matchMedia('(pointer: coarse)').matches

function detectTier(): Tier {
  const forced = params.get('tier')
  if (forced === 'low' || forced === 'medium' || forced === 'high') return forced
  if (prefersReducedMotion) return 'low'
  const cores = navigator.hardwareConcurrency ?? 4
  // deviceMemory n'existe que sur Chromium ; absent, on ne pénalise pas.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  if (isTouch || cores <= 4 || memory <= 4) return 'medium'
  return 'high'
}

const initial = detectTier()

type QualityState = {
  tier: Tier
  // Pause des animations (WCAG 2.2.2) : activée d'office si l'utilisateur a demandé moins d'animations.
  paused: boolean
  stepDown: () => void
  stepUp: () => void
  togglePaused: () => void
}

export const useQuality = create<QualityState>((set, get) => ({
  tier: initial,
  paused: prefersReducedMotion,
  stepDown: () => {
    const i = ORDER.indexOf(get().tier)
    if (i > 0) set({ tier: ORDER[i - 1] })
  },
  // Ne remonte jamais au-dessus de l'estimation de départ (ou du niveau forcé).
  stepUp: () => {
    const i = ORDER.indexOf(get().tier)
    if (i < ORDER.indexOf(initial)) set({ tier: ORDER[i + 1] })
  },
  togglePaused: () => set({ paused: !get().paused }),
}))

// Plafond de densité de pixels par niveau : le premier levier de performance, presque invisible.
export const DPR: Record<Tier, [number, number]> = {
  low: [1, 1],
  medium: [1, 1.5],
  high: [1, 2],
}
