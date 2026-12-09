// Committee state shared by every window on this device (chair, tech, backroom).
// Saved to localStorage and mirrored over BroadcastChannel, same as the clock.
// TODO(milestone 2): mirror to Supabase through the outbox for multi-device rooms.

import { appendFeed, makeEntry, type Actor, type FeedEntry, type FeedKind } from './feed'
import type { ResolutionLink } from './links'
import type { FloorMotion } from './motions'
import type { Observation } from './observations'
import type { CommitteeKind, PipelineItem } from './pipeline'
import type { Position } from './roster'
import type { Caucus, SpeakersList } from './speakers'
import type { AgendaBlock, TimelineEvent } from './timeline'
import { emptySpeakersList } from './speakers'
import type { AttendanceStatus } from './types'

export interface ScoreCell {
  score: number | null
  note: string
}

export const cellKey = (positionId: string, activity: string) => `${positionId}::${activity}`

/** Two people changed the same item; the server kept one and stored the other here. */
export interface SyncConflict {
  id: string
  collection: string
  item_id: string
  kept: unknown
  kept_by: string
  other: unknown
  other_by: string
  at: number
}

export interface CommitteeState {
  kind: CommitteeKind
  positions: Position[]
  attendance: Record<string, AttendanceStatus>
  gsl: SpeakersList
  caucus: Caucus | null
  motions: FloorMotion[]
  pipeline: PipelineItem[]
  feed: FeedEntry[]
  timeline: TimelineEvent[]
  agenda: AgendaBlock[]
  /** Room-facing Google Doc and current Slides deck. */
  docUrl: string
  slidesUrl: string
  resolutions: ResolutionLink[]
  /** Points of information per position for the session. */
  pois: Record<string, number>
  /** Chairs' private note per position, beside the scoring sheet. */
  delegateNotes: Record<string, string>
  /** Helper observations awaiting chair review. */
  observations: Observation[]
  /** Feedback grid: score and note per `${positionId}::${activity}`. Blank score is null, not 0. */
  scores: Record<string, ScoreCell>
  /** Scoring columns chairs added besides caucuses. */
  columns: string[]
  /** Unresolved edit conflicts (chairs only). */
  conflicts: SyncConflict[]
  /** Chairs record award decisions however they choose. No ranking. */
  awards: { text: string; by: string; at: number } | null
  /** Speech count per position for the session (GSL calls and caucus speeches). */
  speeches: Record<string, number>
  updated_at: number
}

export const emptyCommitteeState = (): CommitteeState => ({
  kind: 'general_assembly',
  positions: [],
  attendance: {},
  gsl: emptySpeakersList(),
  caucus: null,
  motions: [],
  pipeline: [],
  feed: [],
  timeline: [],
  agenda: [],
  docUrl: '',
  slidesUrl: '',
  resolutions: [],
  pois: {},
  delegateNotes: {},
  observations: [],
  scores: {},
  columns: ['General debate'],
  conflicts: [],
  awards: null,
  speeches: {},
  updated_at: 0,
})

export function countPoi(state: CommitteeState, positionId: string, delta: 1 | -1): CommitteeState {
  const n = Math.max(0, (state.pois[positionId] ?? 0) + delta)
  return { ...state, pois: { ...state.pois, [positionId]: n } }
}

export function countSpeech(state: CommitteeState, positionId: string | null, delta = 1): CommitteeState {
  if (!positionId) return state
  const n = Math.max(0, (state.speeches[positionId] ?? 0) + delta)
  return { ...state, speeches: { ...state.speeches, [positionId]: n } }
}

/** Adds one activity feed entry for a saved action. */
export function withFeed(
  state: CommitteeState,
  actor: Actor,
  kind: FeedKind,
  text: string,
  restricted = false,
): CommitteeState {
  return { ...state, feed: appendFeed(state.feed, makeEntry(actor, kind, text, { restricted })) }
}

/** New session: fresh attendance, speech and POI counts; roster and speakers list carry forward. */
export function startNewSession(state: CommitteeState): CommitteeState {
  return { ...state, attendance: {}, speeches: {}, pois: {} }
}

const key = (committeeId: string) => `chairio:committee:${committeeId}`

export function loadCommittee(committeeId: string): CommitteeState {
  try {
    const raw = localStorage.getItem(key(committeeId))
    return raw ? { ...emptyCommitteeState(), ...(JSON.parse(raw) as CommitteeState) } : emptyCommitteeState()
  } catch {
    return emptyCommitteeState()
  }
}

export function saveCommittee(committeeId: string, state: CommitteeState) {
  localStorage.setItem(key(committeeId), JSON.stringify(state))
}

export function openCommitteeChannel(committeeId: string, onState: (s: CommitteeState) => void) {
  const ch = new BroadcastChannel(key(committeeId))
  ch.onmessage = (e: MessageEvent<CommitteeState>) => onState(e.data)
  const onStorage = (e: StorageEvent) => {
    if (e.key === key(committeeId) && e.newValue) onState(JSON.parse(e.newValue) as CommitteeState)
  }
  window.addEventListener('storage', onStorage)
  return {
    publish(s: CommitteeState) {
      localStorage.setItem(key(committeeId), JSON.stringify(s))
      ch.postMessage(s)
    },
    close() {
      ch.close()
      window.removeEventListener('storage', onStorage)
    },
  }
}
