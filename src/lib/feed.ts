// Shared staff activity feed. Every saved action writes one entry. The projector never
// reads it, and backroom entries are hidden from roles without backroom access.

export type Role = 'chair' | 'tech' | 'backroom' | 'helper'
export type FeedKind = 'floor' | 'pipeline' | 'timeline' | 'announcement' | 'roster'

export interface Actor {
  name: string
  role: Role
  /** One id per open window, so a window is not notified of its own actions. */
  source: string
}

export interface FeedEntry {
  id: string
  at: number
  by: string
  role: Role
  source: string
  kind: FeedKind
  text: string
  /** Backroom-only detail (crisis note contents). */
  restricted: boolean
}

export const FEED_LIMIT = 500

export const ROLE_LABEL: Record<Role, string> = {
  chair: 'Chair',
  tech: 'Tech',
  backroom: 'Backroom',
  helper: 'Helper',
}

export function makeEntry(
  actor: Actor,
  kind: FeedKind,
  text: string,
  opts: { restricted?: boolean; now?: number; id?: string } = {},
): FeedEntry {
  return {
    id: opts.id ?? crypto.randomUUID(),
    at: opts.now ?? Date.now(),
    by: actor.name,
    role: actor.role,
    source: actor.source,
    kind,
    text,
    restricted: opts.restricted ?? false,
  }
}

export function appendFeed(feed: FeedEntry[], entry: FeedEntry, limit = FEED_LIMIT): FeedEntry[] {
  const next = [...feed, entry]
  return next.length > limit ? next.slice(next.length - limit) : next
}

export const canSee = (e: FeedEntry, role: Role) =>
  !e.restricted || role === 'chair' || role === 'backroom'

export function visibleFeed(feed: FeedEntry[], role: Role, kinds?: FeedKind[]): FeedEntry[] {
  return feed.filter((e) => canSee(e, role) && (!kinds || kinds.includes(e.kind)))
}

/** Entries this window has not seen: newer than lastSeen, from someone else, visible to the role. */
export function unread(feed: FeedEntry[], actor: Pick<Actor, 'role' | 'source'>, lastSeenAt: number): FeedEntry[] {
  return feed.filter((e) => e.at > lastSeenAt && e.source !== actor.source && canSee(e, actor.role))
}
