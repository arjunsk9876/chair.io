import { describe, expect, it } from 'vitest'
import {
  active,
  addPositions,
  countAttendance,
  parsePositions,
  searchPositions,
  setRemoved,
  updatePosition,
} from './roster'

let n = 0
const id = () => `p${++n}`
const names = (...list: string[]) => list.map((name) => ({ name }))

describe('parsePositions', () => {
  it('reads position and optional delegate from tab or comma rows', () => {
    expect(parsePositions('Brazil\tAna Silva\n\n"Japan"\r\nMinister of Defence, Sam Lee\n  Kenya  \n')).toEqual([
      { name: 'Brazil', delegate: 'Ana Silva' },
      { name: 'Japan', delegate: '' },
      { name: 'Minister of Defence', delegate: 'Sam Lee' },
      { name: 'Kenya', delegate: '' },
    ])
  })
})

describe('addPositions', () => {
  it('flags case-insensitive duplicates and restores removed matches', () => {
    let { positions, added, duplicates } = addPositions([], names('Brazil', 'Japan', 'brazil'), id)
    expect(added).toEqual(['Brazil', 'Japan'])
    expect(duplicates).toEqual(['brazil'])

    positions = setRemoved(positions, positions[0].id, true)
    expect(active(positions).map((p) => p.name)).toEqual(['Japan'])

    const again = addPositions(positions, [{ name: 'BRAZIL', delegate: 'Ana' }], id)
    expect(again.added).toEqual(['BRAZIL'])
    expect(active(again.positions).map((p) => [p.name, p.delegate])).toEqual([
      ['Brazil', 'Ana'],
      ['Japan', ''],
    ])
    expect(again.positions).toHaveLength(2)
  })

  it('edits a position in place', () => {
    const { positions } = addPositions([], names('Brazil'), id)
    const edited = updatePosition(positions, positions[0].id, { delegate: 'Ana Silva' })
    expect(edited[0]).toMatchObject({ name: 'Brazil', delegate: 'Ana Silva' })
  })
})

describe('searchPositions', () => {
  const { positions } = addPositions(
    [],
    [
      { name: 'Brazil', delegate: 'Ana Silva' },
      { name: 'Brunei' },
      { name: 'Minister of Defence', delegate: 'Sam Lee' },
      { name: 'Bolivia' },
      { name: 'Guinea-Bissau' },
    ],
    id,
  )

  it('opens Brazil from "Bra"', () => {
    expect(searchPositions(positions, 'Bra')[0].name).toBe('Brazil')
  })

  it('matches any word of the position or delegate after whole-name prefixes', () => {
    expect(searchPositions(positions, 'def').map((p) => p.name)).toEqual(['Minister of Defence'])
    expect(searchPositions(positions, 'bis').map((p) => p.name)).toEqual(['Guinea-Bissau'])
    expect(searchPositions(positions, 'lee').map((p) => p.name)).toEqual(['Minister of Defence'])
  })

  it('returns nothing for an empty query', () => {
    expect(searchPositions(positions, '  ')).toEqual([])
  })
})

describe('countAttendance', () => {
  it('counts statuses for active positions only', () => {
    const { positions } = addPositions([], names('A', 'B', 'C', 'D'), id)
    const removedD = setRemoved(positions, positions[3].id, true)
    const counts = countAttendance(removedD, {
      [positions[0].id]: 'present_and_voting',
      [positions[1].id]: 'present',
      [positions[3].id]: 'present',
    })
    expect(counts).toEqual({
      present: 1,
      present_and_voting: 1,
      absent: 0,
      unmarked: 1,
      presentTotal: 2,
    })
  })
})
