// La Roulette de l'empathie : 20 secondes dans la peau d'un autre visiteur,
// puis le Croupier demande quelle carte l'aurait aidé.

import type { CardId } from './cards'

export type Contrainte = {
  id: 'flou' | 'gris' | 'tunnel' | 'cataracte'
  name: string
  slot: string // case de la roulette
  description: string
  // Filtre CSS appliqué au musée (#root), ou overlay pour la vision tunnel.
  filter: string | null
  answers: CardId[] // cartes qui aident vraiment
}

export const CONTRAINTES: Contrainte[] = [
  {
    id: 'flou',
    name: 'Vision floue',
    slot: '🌫️',
    description: 'La myopie forte ou la basse vision rendent les petits textes illisibles.',
    filter: 'blur(2.5px)',
    answers: ['cartel-geant', 'audioguide'],
  },
  {
    id: 'gris',
    name: 'Achromatopsie',
    slot: '🩶',
    description: 'Sans perception des couleurs, une information donnée par la couleur seule disparaît.',
    filter: 'grayscale(1)',
    answers: ['fil-d-ariane', 'contraste-royal'],
  },
  {
    id: 'tunnel',
    name: 'Vision tunnel',
    slot: '🔦',
    description: 'Le glaucome réduit le champ de vision : on ne voit qu’au centre.',
    filter: null,
    answers: ['audioguide', 'cartel-geant'],
  },
  {
    id: 'cataracte',
    name: 'Cataracte',
    slot: '☁️',
    description: 'Le cristallin s’opacifie : tout devient pâle et peu contrasté.',
    filter: 'contrast(0.45) brightness(1.25)',
    answers: ['contraste-royal', 'pleine-lumiere'],
  },
]

export const DUREE = 20 // secondes
