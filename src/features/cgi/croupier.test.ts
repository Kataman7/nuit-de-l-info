import { describe, expect, it } from 'vitest'
import { announce, deal, emptySignals, evaluateHand, learn, probabilities, scoreCards, shouldNudge } from './croupier'

// Générateur pseudo-aléatoire déterministe pour des tirages reproductibles.
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

describe('le Croupier lit le comportement', () => {
  it('propose « Grandes portes » à qui rate des boutons', () => {
    const signals = { ...emptySignals(), missedClicks: 6 }
    const best = scoreCards(signals, {}).sort((a, b) => b.score - a.score)[0]
    expect(best.card.id).toBe('grandes-portes')
    expect(best.reason).toBe('missedClicks')
  })

  it("propose « Fil d'Ariane » à qui navigue au clavier", () => {
    const signals = { ...emptySignals(), keyboard: 20 }
    const best = scoreCards(signals, {}).sort((a, b) => b.score - a.score)[0]
    expect(best.card.id).toBe('fil-d-ariane')
  })

  it('les probabilités affichées somment à 1', () => {
    const total = probabilities(scoreCards(emptySignals(), {})).reduce((s, x) => s + x.p, 0)
    expect(total).toBeCloseTo(1, 10)
  })
})

describe('la donne', () => {
  it('distribue 3 cartes différentes, jamais une carte déjà en jeu', () => {
    const hand = deal(emptySignals(), {}, ['audioguide'], 3, seeded(42))
    expect(hand).toHaveLength(3)
    expect(new Set(hand.map((d) => d.id)).size).toBe(3)
    expect(hand.map((d) => d.id)).not.toContain('audioguide')
  })

  it('favorise nettement la carte la plus pertinente', () => {
    const signals = { ...emptySignals(), reducedMotion: 1 }
    const random = seeded(7)
    let hits = 0
    for (let i = 0; i < 200; i++) if (deal(signals, {}, [], 1, random)[0].id === 'visite-lente') hits++
    expect(hits).toBeGreaterThan(80)
  })

  it('explique sa main avec la raison observée', () => {
    const signals = { ...emptySignals(), missedClicks: 4 }
    const text = announce([{ id: 'grandes-portes', reason: 'missedClicks', p: 0.5 }], signals)
    expect(text).toContain('4 boutons')
    expect(text).toContain('Grandes portes')
  })
})

describe('apprentissage', () => {
  it('garder renforce, se coucher affaiblit, et les valeurs restent bornées', () => {
    let prefs = learn({}, 'audioguide', 'keep')
    expect(prefs.audioguide).toBeGreaterThan(0)
    prefs = learn(prefs, 'audioguide', 'fold')
    prefs = learn(prefs, 'audioguide', 'fold')
    expect(prefs.audioguide).toBeLessThan(0)
    for (let i = 0; i < 50; i++) prefs = learn(prefs, 'audioguide', 'fold')
    expect(prefs.audioguide).toBeGreaterThanOrEqual(-2.5)
  })

  it('ne relance pas une carte que le visiteur a refusée plusieurs fois', () => {
    const signals = { ...emptySignals(), missedClicks: 10 }
    expect(shouldNudge(signals, {}, [])).toBe('grandes-portes')
    expect(shouldNudge(signals, { 'grandes-portes': -1.5 }, [])).not.toBe('grandes-portes')
  })
})

describe('combinaisons', () => {
  it('reconnaît paire, double paire et quinte royale', () => {
    expect(evaluateHand(['audioguide'])).toBeNull()
    expect(evaluateHand(['cartel-geant', 'lecture-facile'])?.name).toBe('Paire')
    expect(evaluateHand(['cartel-geant', 'lecture-facile', 'visite-lente', 'salle-calme'])?.name).toBe('Double paire')
    expect(
      evaluateHand(['cartel-geant', 'contraste-royal', 'visite-lente', 'grandes-portes', 'audioguide'])?.name,
    ).toBe("Quinte royale d'accessibilité")
  })
})
