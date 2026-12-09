// Helpers submit attributed observations for chairs to review. Helpers cannot see scores.

export interface Observation {
  id: string
  positionId: string
  activity: string
  text: string
  by: string
  at: number
  reviewed: boolean
}

export function addObservation(
  list: Observation[],
  o: Pick<Observation, 'positionId' | 'activity' | 'text' | 'by'>,
  now = Date.now(),
  id: string = crypto.randomUUID(),
): Observation[] {
  if (!o.text.trim()) return list
  return [...list, { ...o, text: o.text.trim(), id, at: now, reviewed: false }]
}

export const markReviewed = (list: Observation[], id: string, reviewed = true) =>
  list.map((o) => (o.id === id ? { ...o, reviewed } : o))

export const unreviewed = (list: Observation[]) => list.filter((o) => !o.reviewed)

export const forPosition = (list: Observation[], positionId: string) =>
  list.filter((o) => o.positionId === positionId)
