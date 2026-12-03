import { CARDS, type CardId } from './cards'

// Ticket de sortie (comme les tickets « TITO » des casinos) : les cartes gardées tiennent
// dans un code court, à recopier ou à ouvrir en lien sur un autre appareil.
// Format : 2046-<cartes en base 36>-<clé de contrôle>, par exemple 2046-1F-7.

const checksum = (mask: number) => ((mask * 7 + 3) % 36).toString(36).toUpperCase()

export function encodeTicket(active: CardId[]): string {
  const mask = CARDS.reduce((m, c, i) => (active.includes(c.id) ? m | (1 << i) : m), 0)
  return `2046-${mask.toString(36).toUpperCase().padStart(2, '0')}-${checksum(mask)}`
}

export function decodeTicket(code: string): CardId[] | null {
  const match = code.trim().toUpperCase().match(/^(?:2046-?)?([0-9A-Z]{1,2})-?([0-9A-Z])$/)
  if (!match) return null
  const mask = parseInt(match[1], 36)
  if (Number.isNaN(mask) || mask >= 1 << CARDS.length || checksum(mask) !== match[2]) return null
  return CARDS.filter((_, i) => mask & (1 << i)).map((c) => c.id)
}

export function ticketLink(active: CardId[]): string {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('ticket', encodeTicket(active))
  return url.toString()
}
