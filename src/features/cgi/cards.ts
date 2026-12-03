// Le jeu de cartes de la Maison : chaque carte est une adaptation réelle du musée.
// Les familles servent aux combinaisons de poker (paire, double paire, quinte royale).

export type Family = 'vue' | 'lecture' | 'mouvement' | 'navigation' | 'ecoute'

export type SignalName =
  | 'missedClicks'
  | 'rageClicks'
  | 'zoom'
  | 'keyboard'
  | 'dwell'
  | 'fastScroll'
  | 'selections'
  | 'reducedMotion'
  | 'moreContrast'

export type CardId =
  | 'cartel-geant'
  | 'lecture-facile'
  | 'contraste-royal'
  | 'pleine-lumiere'
  | 'visite-lente'
  | 'salle-calme'
  | 'temps-suspendu'
  | 'grandes-portes'
  | 'fil-d-ariane'
  | 'audioguide'

export type Card = {
  id: CardId
  name: string
  family: Family
  symbol: string
  // Ce que la carte change, dit simplement au visiteur.
  effect: string
  // Poids de chaque signal de comportement dans la décision du Croupier.
  affinity: Partial<Record<SignalName, number>>
}

export const FAMILIES: Record<Family, { label: string; suit: string }> = {
  vue: { label: 'Vue', suit: '♦' },
  lecture: { label: 'Lecture', suit: '♠' },
  mouvement: { label: 'Mouvement', suit: '♣' },
  navigation: { label: 'Navigation', suit: '♥' },
  ecoute: { label: 'Écoute', suit: '★' },
}

export const CARDS: Card[] = [
  {
    id: 'cartel-geant',
    name: 'Cartel géant',
    family: 'lecture',
    symbol: '🔎',
    effect: 'Agrandit tous les textes du musée de 25 %.',
    affinity: { zoom: 1.4, dwell: 0.5, missedClicks: 0.3 },
  },
  {
    id: 'lecture-facile',
    name: 'Lecture facile',
    family: 'lecture',
    symbol: '📖',
    effect: 'Espace les lettres, les mots et les lignes, avec une police plus lisible (aide en cas de dyslexie).',
    affinity: { dwell: 0.9, selections: 0.6 },
  },
  {
    id: 'contraste-royal',
    name: 'Contraste royal',
    family: 'vue',
    symbol: '👑',
    effect: 'Renforce fortement le contraste des couleurs.',
    affinity: { moreContrast: 2, zoom: 0.5, dwell: 0.2 },
  },
  {
    id: 'pleine-lumiere',
    name: 'Pleine lumière',
    family: 'vue',
    symbol: '☀️',
    effect: 'Passe le musée en fond clair, plus confortable pour certaines vues (astigmatisme).',
    affinity: { zoom: 0.4, dwell: 0.3 },
  },
  {
    id: 'visite-lente',
    name: 'Visite lente',
    family: 'mouvement',
    symbol: '🐢',
    effect: 'Met en pause toutes les animations du musée.',
    affinity: { reducedMotion: 2, rageClicks: 0.4 },
  },
  {
    id: 'salle-calme',
    name: 'Salle calme',
    family: 'mouvement',
    symbol: '🕯️',
    effect: 'Passe en mode sobre : 3D allégée et décor atténué, moins de distractions.',
    affinity: { fastScroll: 0.9, rageClicks: 0.8, reducedMotion: 0.8 },
  },
  {
    id: 'temps-suspendu',
    name: 'Temps suspendu',
    family: 'mouvement',
    symbol: '⏳',
    effect: 'Fige le sablier du musée : les souvenirs du futur ne s’effacent plus, prenez votre temps.',
    affinity: { dwell: 1.3, selections: 0.4, zoom: 0.3 },
  },
  {
    id: 'grandes-portes',
    name: 'Grandes portes',
    family: 'navigation',
    symbol: '🚪',
    effect: 'Agrandit les boutons, les liens et le curseur : plus facile à viser.',
    affinity: { missedClicks: 1.6, rageClicks: 0.7 },
  },
  {
    id: 'fil-d-ariane',
    name: "Fil d'Ariane",
    family: 'navigation',
    symbol: '🧵',
    effect: 'Rend le focus clavier très visible et souligne tous les liens.',
    affinity: { keyboard: 1.8 },
  },
  {
    id: 'audioguide',
    name: 'Audioguide',
    family: 'ecoute',
    symbol: '🎧',
    effect: 'Lit à voix haute le texte que vous sélectionnez ou l’élément qui a le focus.',
    affinity: { selections: 1.2, dwell: 0.8, zoom: 0.3 },
  },
]

export const cardById = (id: CardId): Card => {
  const card = CARDS.find((c) => c.id === id)
  if (!card) throw new Error(`Carte inconnue : ${id}`)
  return card
}
