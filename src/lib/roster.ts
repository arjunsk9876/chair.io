import type { AttendanceStatus } from './types'

export interface Position {
  id: string
  /** Country, person or portfolio the chair entered, e.g. "Brazil" or "Minister of Defence". */
  name: string
  /** Optional delegate who holds the position. */
  delegate: string
  /** Soft-removed so Undo can bring it back with its history. */
  removed: boolean
}

const norm = (s: string) => s.trim().toLocaleLowerCase()

export interface NewPosition {
  name: string
  delegate?: string
}

const unquote = (s: string) => s.trim().replace(/^"(.*)"$/, '$1').trim()

/**
 * Reads pasted rows from Sheets, a CSV or a typed list, one member per line.
 * First column is the position, optional second column the delegate's name.
 */
export function parsePositions(text: string): NewPosition[] {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const [name = '', delegate = ''] = line.split(line.includes('\t') ? '\t' : ',').map(unquote)
      return { name, delegate }
    })
    .filter((p) => p.name)
}

/** Adds names, skipping blanks and case-insensitive duplicates. Restores removed matches. */
export function addPositions(
  current: Position[],
  entries: readonly NewPosition[],
  makeId: () => string = () => crypto.randomUUID(),
): { positions: Position[]; added: string[]; duplicates: string[] } {
  const positions = [...current]
  const added: string[] = []
  const duplicates: string[] = []
  for (const entry of entries) {
    const name = entry.name.trim()
    const delegate = entry.delegate?.trim() ?? ''
    if (!name) continue
    const i = positions.findIndex((p) => norm(p.name) === norm(name))
    if (i === -1) {
      positions.push({ id: makeId(), name, delegate, removed: false })
      added.push(name)
    } else if (positions[i].removed) {
      positions[i] = { ...positions[i], removed: false, delegate: delegate || positions[i].delegate }
      added.push(name)
    } else {
      duplicates.push(name)
    }
  }
  return { positions, added, duplicates }
}

export function updatePosition(
  positions: Position[],
  id: string,
  patch: Partial<Pick<Position, 'name' | 'delegate'>>,
): Position[] {
  return positions.map((p) => (p.id === id ? { ...p, ...patch } : p))
}

export function setRemoved(positions: Position[], id: string, removed: boolean): Position[] {
  return positions.map((p) => (p.id === id ? { ...p, removed } : p))
}

export const active = (positions: Position[]) =>
  positions.filter((p) => !p.removed).sort((a, b) => a.name.localeCompare(b.name))

/** Prefix match on the whole name first, then on any word of the name or delegate. */
export function searchPositions(positions: Position[], query: string): Position[] {
  const q = norm(query)
  if (!q) return []
  const list = active(positions)
  const starts = list.filter((p) => norm(p.name).startsWith(q))
  const words = list.filter(
    (p) =>
      !starts.includes(p) &&
      norm(`${p.name} ${p.delegate}`).split(/[\s-]+/).some((w) => w.startsWith(q)),
  )
  return [...starts, ...words]
}

export function countAttendance(
  positions: Position[],
  attendance: Record<string, AttendanceStatus>,
) {
  const counts = { present: 0, present_and_voting: 0, absent: 0, unmarked: 0 }
  for (const p of active(positions)) {
    const s = attendance[p.id]
    if (s) counts[s]++
    else counts.unmarked++
  }
  return { ...counts, presentTotal: counts.present + counts.present_and_voting }
}
