import { describe, expect, it } from 'vitest'
import { isPermanent } from '../outbox'
import { coalesce } from './engine'

describe('coalesce', () => {
  it('keeps the latest value per item, in last-touched order', () => {
    expect(
      coalesce([
        { collection: 'scores', item_id: 'a', data: { v: 1 }, deleted: false },
        { collection: 'pois', item_id: 'b', data: { v: 1 }, deleted: false },
        { collection: 'scores', item_id: 'a', data: { v: 2 }, deleted: false },
      ]),
    ).toEqual([
      { collection: 'pois', item_id: 'b', data: { v: 1 }, deleted: false },
      { collection: 'scores', item_id: 'a', data: { v: 2 }, deleted: false },
    ])
  })

  it('keeps the base version from the first edit so conflicts are still detected', () => {
    const [c] = coalesce([
      { collection: 'scores', item_id: 'a', data: { v: 1 }, deleted: false, base_version: 3 },
      { collection: 'scores', item_id: 'a', data: { v: 2 }, deleted: false, base_version: 3 },
    ])
    expect(c).toMatchObject({ data: { v: 2 }, base_version: 3 })
  })
})

describe('isPermanent', () => {
  it('drops refused changes and retries network failures', () => {
    expect(isPermanent('42501')).toBe(true) // no permission
    expect(isPermanent('P0001')).toBe(true) // raised exception
    expect(isPermanent('23505')).toBe(true) // constraint
    expect(isPermanent(undefined)).toBe(false) // network
    expect(isPermanent('PGRST301')).toBe(false) // expired token: retry after refresh
  })
})
