// Ce que font vraiment les cartes : chaque carte en jeu modifie le musée.
// Les cartes visuelles passent par des attributs data-cgi-* sur <html> (voir cgi.css) ;
// « Visite lente » et « Salle calme » pilotent la qualité adaptative déjà présente dans le site.

import { useQuality, type Tier } from '../../lib/quality'
import { useVisit } from '../musee/state'
import type { CardId } from './cards'

const ATTRIBUTES: Partial<Record<CardId, string>> = {
  'cartel-geant': 'data-cgi-texte',
  'lecture-facile': 'data-cgi-facile',
  'contraste-royal': 'data-cgi-contraste',
  'pleine-lumiere': 'data-cgi-lumiere',
  'salle-calme': 'data-cgi-calme',
  'grandes-portes': 'data-cgi-portes',
  'fil-d-ariane': 'data-cgi-ariane',
}

// Ce que la Maison a changé, pour pouvoir le rendre tel quel quand la carte quitte la table.
let pausedBefore: boolean | null = null
let tierBefore: Tier | null = null
let chronoBefore: boolean | null = null

export function applyCards(active: CardId[]) {
  const root = document.documentElement
  for (const [id, attribute] of Object.entries(ATTRIBUTES) as [CardId, string][]) {
    root.toggleAttribute(attribute, active.includes(id))
  }

  const quality = useQuality.getState()
  if (active.includes('visite-lente')) {
    if (pausedBefore === null) pausedBefore = quality.paused
    if (!quality.paused) useQuality.setState({ paused: true })
  } else if (pausedBefore !== null) {
    useQuality.setState({ paused: pausedBefore })
    pausedBefore = null
  }

  if (active.includes('salle-calme')) {
    if (tierBefore === null) tierBefore = quality.tier
    useQuality.setState({ tier: 'low' })
  } else if (tierBefore !== null) {
    useQuality.setState({ tier: tierBefore })
    tierBefore = null
  }

  // « Temps suspendu » coupe le chrono des souvenirs du musée (WCAG 2.2.1, déjà prévu par le musée).
  const visit = useVisit.getState()
  if (active.includes('temps-suspendu')) {
    if (chronoBefore === null) chronoBefore = visit.sansChrono
    if (!visit.sansChrono) visit.toggleSansChrono()
  } else if (chronoBefore !== null) {
    if (visit.sansChrono !== chronoBefore) visit.toggleSansChrono()
    chronoBefore = null
  }

  setAudioguide(active.includes('audioguide'))
}

// --- Audioguide : synthèse vocale du navigateur, en français ---
let audioguideOn = false

const speak = (text: string) => {
  if (!('speechSynthesis' in window)) return
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 400)
  if (!clean) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(clean)
  utterance.lang = 'fr-FR'
  utterance.rate = 0.95
  window.speechSynthesis.speak(utterance)
}

const onFocus = (e: FocusEvent) => {
  const el = e.target as HTMLElement | null
  if (!el || el.closest('.cgi-root')) return
  speak(el.getAttribute('aria-label') ?? el.innerText ?? '')
}

const onSelect = () => {
  const text = document.getSelection()?.toString() ?? ''
  if (text.trim().length > 2) speak(text)
}

function setAudioguide(on: boolean) {
  if (on === audioguideOn) return
  audioguideOn = on
  if (on) {
    document.addEventListener('focusin', onFocus)
    document.addEventListener('mouseup', onSelect)
    document.addEventListener('keyup', onSelect)
    speak('Audioguide activé. Sélectionnez un texte ou naviguez au clavier pour l’entendre.')
  } else {
    document.removeEventListener('focusin', onFocus)
    document.removeEventListener('mouseup', onSelect)
    document.removeEventListener('keyup', onSelect)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }
}

export const audioguideAvailable = () => 'speechSynthesis' in window
