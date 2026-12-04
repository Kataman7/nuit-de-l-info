import { describe, expect, it } from 'vitest'

describe('test contrôlé du CI sur main', () => {
  it('signale volontairement un échec', () => {
    expect('échec').toBe('succès')
  })
})
