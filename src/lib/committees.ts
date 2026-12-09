// Committees of the conference, kept on this device until the database lands.

import { emptyCommitteeState, saveCommittee } from './committeeState'
import type { CommitteeKind } from './pipeline'

export interface CommitteeEntry {
  id: string
  name: string
  kind: CommitteeKind
}

const KEY = 'chairio:committees'

export const KIND_LABEL: Record<CommitteeKind, string> = {
  general_assembly: 'General assembly',
  specialized: 'Specialized',
  crisis: 'Crisis',
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 40) || 'committee'
  )
}

/** A slug not already taken: "unsc", "unsc-2", … */
export function uniqueId(name: string, taken: string[]): string {
  const base = slugify(name)
  if (!taken.includes(base)) return base
  let n = 2
  while (taken.includes(`${base}-${n}`)) n++
  return `${base}-${n}`
}

export function loadCommittees(): CommitteeEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as CommitteeEntry[]
  } catch {
    return []
  }
}

export function saveCommittees(list: CommitteeEntry[]) {
  localStorage.setItem(KEY, JSON.stringify(list))
}

export function createCommittee(list: CommitteeEntry[], name: string, kind: CommitteeKind): CommitteeEntry[] {
  const entry = { id: uniqueId(name, list.map((c) => c.id)), name: name.trim(), kind }
  saveCommittee(entry.id, { ...emptyCommitteeState(), kind })
  return [...list, entry]
}
