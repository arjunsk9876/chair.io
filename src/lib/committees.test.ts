// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { loadCommittee } from './committeeState'
import { createCommittee, slugify, uniqueId } from './committees'

describe('committees', () => {
  beforeEach(() => localStorage.clear())

  it('makes readable, unique ids', () => {
    expect(slugify('  UN Security Council! ')).toBe('un-security-council')
    expect(slugify('Cabinet de crise — Côte')).toBe('cabinet-de-crise-cote')
    expect(slugify('!!!')).toBe('committee')
    expect(uniqueId('DISEC', ['disec', 'disec-2'])).toBe('disec-3')
  })

  it('creates a committee with its type saved in state', () => {
    const list = createCommittee([], 'Crisis Cabinet', 'crisis')
    expect(list).toEqual([{ id: 'crisis-cabinet', name: 'Crisis Cabinet', kind: 'crisis' }])
    expect(loadCommittee('crisis-cabinet').kind).toBe('crisis')
  })
})
