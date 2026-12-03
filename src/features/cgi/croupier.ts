// Le cerveau du Croupier : un bandit contextuel qui apprend en ligne.
// Contexte = signaux de comportement du visiteur ; actions = cartes ; récompense = garder (+) ou se coucher (-).
// Logique pure (sans navigateur) : testée dans croupier.test.ts.

import { CARDS, FAMILIES, type Card, type CardId, type Family, type SignalName } from './cards'

export type Signals = Record<SignalName, number>

export const emptySignals = (): Signals => ({
  missedClicks: 0,
  rageClicks: 0,
  zoom: 0,
  keyboard: 0,
  dwell: 0,
  fastScroll: 0,
  selections: 0,
  reducedMotion: 0,
  moreContrast: 0,
})

// Préférences apprises : un biais par carte, ajusté par les choix du visiteur.
export type Prefs = Partial<Record<CardId, number>>

// Saturation de chaque signal : au-delà de ~k événements, un signal n'en dit pas plus.
const SATURATION: Record<SignalName, number> = {
  missedClicks: 3,
  rageClicks: 1,
  zoom: 2,
  keyboard: 8,
  dwell: 3,
  fastScroll: 4,
  selections: 2,
  reducedMotion: 1,
  moreContrast: 1,
}

const BASE = 0.15 // toute carte garde une petite chance : le Croupier explore aussi
const LEARNING_RATE = 0.6
const PREF_LIMIT = 2.5

export const normalize = (name: SignalName, value: number) => value / (value + SATURATION[name])

export type Scored = { card: Card; score: number; reason: SignalName | null }

export function scoreCards(signals: Signals, prefs: Prefs): Scored[] {
  return CARDS.map((card) => {
    let score = BASE + (prefs[card.id] ?? 0)
    let reason: SignalName | null = null
    let best = 0
    for (const [name, weight] of Object.entries(card.affinity) as [SignalName, number][]) {
      const part = weight * normalize(name, signals[name])
      score += part
      if (part > best) {
        best = part
        reason = name
      }
    }
    return { card, score, reason: best > 0.15 ? reason : null }
  })
}

// Probabilités de tirage (softmax) : affichées au visiteur, la Maison ne triche pas.
export function probabilities(scored: Scored[], temperature = 0.45): { id: CardId; p: number }[] {
  const max = Math.max(...scored.map((s) => s.score))
  const exps = scored.map((s) => Math.exp((s.score - max) / temperature))
  const total = exps.reduce((a, b) => a + b, 0)
  return scored.map((s, i) => ({ id: s.card.id, p: exps[i] / total }))
}

export type Dealt = { id: CardId; reason: SignalName | null; p: number }

// Distribue n cartes sans remise, parmi celles qui ne sont pas déjà en jeu.
export function deal(
  signals: Signals,
  prefs: Prefs,
  exclude: CardId[],
  n = 3,
  random: () => number = Math.random,
): Dealt[] {
  let pool = scoreCards(signals, prefs).filter((s) => !exclude.includes(s.card.id))
  const hand: Dealt[] = []
  while (hand.length < n && pool.length > 0) {
    const probs = probabilities(pool)
    let r = random()
    let index = probs.length - 1
    for (let i = 0; i < probs.length; i++) {
      r -= probs[i].p
      if (r <= 0) {
        index = i
        break
      }
    }
    hand.push({ id: pool[index].card.id, reason: pool[index].reason, p: probs[index].p })
    pool = pool.filter((_, i) => i !== index)
  }
  return hand
}

export type Outcome = 'keep' | 'fold' | 'drop'

// Apprentissage en ligne : garder renforce la carte, se coucher ou la retirer l'affaiblit.
export function learn(prefs: Prefs, id: CardId, outcome: Outcome): Prefs {
  const delta = outcome === 'keep' ? LEARNING_RATE : outcome === 'fold' ? -LEARNING_RATE : -LEARNING_RATE / 2
  const next = Math.max(-PREF_LIMIT, Math.min(PREF_LIMIT, (prefs[id] ?? 0) + delta))
  return { ...prefs, [id]: next }
}

export type Combo = { name: string; bonus: number; description: string } | null

export function evaluateHand(active: CardId[]): Combo {
  const counts = new Map<Family, number>()
  for (const id of active) {
    const family = CARDS.find((c) => c.id === id)?.family
    if (family) counts.set(family, (counts.get(family) ?? 0) + 1)
  }
  const pairs = [...counts.values()].filter((n) => n >= 2).length
  if (counts.size === Object.keys(FAMILIES).length) {
    return { name: "Quinte royale d'accessibilité", bonus: 100, description: 'Une carte de chaque famille : le musée est taillé pour vous.' }
  }
  if (pairs >= 2) return { name: 'Double paire', bonus: 25, description: 'Deux familles complètes.' }
  if (pairs === 1) return { name: 'Paire', bonus: 10, description: 'Deux cartes de la même famille.' }
  return null
}

const REASONS: Record<SignalName, (n: number) => string> = {
  missedClicks: (n) => (n > 1 ? `vous avez frôlé ${n} boutons sans les atteindre` : 'vous avez frôlé un bouton sans l’atteindre'),
  rageClicks: () => 'un bouton a semblé vous résister',
  zoom: () => 'vous avez zoomé sur la page',
  keyboard: () => 'vous visitez au clavier',
  dwell: () => 'vous prenez le temps de lire',
  fastScroll: () => 'vous traversez les salles à grande vitesse',
  selections: () => 'vous sélectionnez du texte',
  reducedMotion: () => 'votre appareil demande moins d’animations',
  moreContrast: () => 'votre appareil demande plus de contraste',
}

// Phrase du Croupier pour présenter une main : explique pourquoi chaque carte est là.
export function announce(hand: Dealt[], signals: Signals): string {
  const withReason = hand.find((d) => d.reason)
  if (!withReason || !withReason.reason) {
    return 'Mesdames et messieurs, faites vos jeux : voici une main au hasard pour découvrir les adaptations du musée.'
  }
  const card = CARDS.find((c) => c.id === withReason.id)!
  const why = REASONS[withReason.reason](Math.round(signals[withReason.reason]))
  return `J'ai remarqué que ${why}. Je vous propose « ${card.name} » ${card.symbol}, et deux autres cartes à tenter.`
}

// Le Croupier ne relance une main que si une carte non jouée devient vraiment pertinente.
export function shouldNudge(signals: Signals, prefs: Prefs, active: CardId[], threshold = 1.0): CardId | null {
  const best = scoreCards(signals, prefs)
    .filter((s) => !active.includes(s.card.id) && (prefs[s.card.id] ?? 0) > -1)
    .sort((a, b) => b.score - a.score)[0]
  return best && best.score >= threshold ? best.card.id : null
}
