import { describe, expect, it } from 'vitest'
import { CARDS, type CardId } from './cards'
import { decodeTicket, encodeTicket } from './ticket'

describe('ticket de sortie', () => {
  it('rend les mêmes cartes une fois encaissé', () => {
    const active: CardId[] = ['cartel-geant', 'audioguide', 'temps-suspendu']
    expect(decodeTicket(encodeTicket(active))?.sort()).toEqual([...active].sort())
  })

  it('fonctionne sans aucune carte et avec toutes les cartes', () => {
    expect(decodeTicket(encodeTicket([]))).toEqual([])
    const all = CARDS.map((c) => c.id)
    expect(decodeTicket(encodeTicket(all))).toEqual(all)
  })

  it('accepte un code tapé à la main, sans tirets ni majuscules', () => {
    const code = encodeTicket(['lecture-facile'])
    expect(decodeTicket(code.toLowerCase().replace(/-/g, ''))).toEqual(['lecture-facile'])
  })

  it('refuse un code faux ou abîmé', () => {
    const code = encodeTicket(['lecture-facile'])
    const broken = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A')
    expect(decodeTicket(broken)).toBeNull()
    expect(decodeTicket('bonjour')).toBeNull()
    expect(decodeTicket('2046-ZZ-0')).toBeNull()
  })
})
