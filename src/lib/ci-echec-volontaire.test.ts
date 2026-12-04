import { describe, expect, it } from 'vitest'

describe('échec volontaire pour éprouver la CI', () => {
  it('fait échouer le contrôle des tests', () => {
    expect('échec').toBe('succès')
  })
})
