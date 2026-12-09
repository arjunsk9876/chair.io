// Crisis committees plan a timeline of events; general assemblies keep an agenda.
// Both are ordered lists of items with a status.

export type TimelineStatus = 'planned' | 'ready' | 'released' | 'skipped'
export type AgendaStatus = 'upcoming' | 'up_next' | 'done'

export interface TimelineEvent {
  id: string
  title: string
  arc: string
  details: string
  status: TimelineStatus
}

export interface AgendaBlock {
  id: string
  title: string
  status: AgendaStatus
}

export const TIMELINE_STATUSES: TimelineStatus[] = ['planned', 'ready', 'released', 'skipped']
export const AGENDA_STATUSES: AgendaStatus[] = ['upcoming', 'up_next', 'done']

type Item = { id: string; status: string }

export function setStatus<T extends Item>(list: T[], id: string, status: T['status']): T[] {
  return list.map((x) => (x.id === id ? { ...x, status } : x))
}

export function moveItem<T extends Item>(list: T[], id: string, delta: -1 | 1): T[] {
  const i = list.findIndex((x) => x.id === id)
  const j = i + delta
  if (i === -1 || j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

export const removeItem = <T extends Item>(list: T[], id: string): T[] => list.filter((x) => x.id !== id)

/** Only one agenda block is "up next"; marking another moves the old one back to upcoming. */
export function markUpNext(blocks: AgendaBlock[], id: string): AgendaBlock[] {
  return blocks.map((b) =>
    b.id === id ? { ...b, status: 'up_next' } : b.status === 'up_next' ? { ...b, status: 'upcoming' } : b,
  )
}

/** The next event backroom staff should release: first ready, else first planned. */
export function nextToRelease(events: TimelineEvent[]): TimelineEvent | null {
  return events.find((e) => e.status === 'ready') ?? events.find((e) => e.status === 'planned') ?? null
}
