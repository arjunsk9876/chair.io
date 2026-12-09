// Domain records. Mirrors supabase/migrations/0001_init.sql.

export type CommitteeType = 'general_assembly' | 'specialized' | 'crisis'
export type ScoringMode = 'individual' | 'shared'
export type StaffRole =
  | 'leadership'
  | 'chair'
  | 'vice_chair'
  | 'tech'
  | 'backroom'
  | 'frontroom'
  | 'crisis_director'
  | 'helper'

export type AttendanceStatus = 'present' | 'present_and_voting' | 'absent'

export type MotionType = 'moderated' | 'unmoderated' | 'other'
export type MotionStatus = 'proposed' | 'voting' | 'passed' | 'failed' | 'not_voted'

export type ActivityKind = 'moderated' | 'unmoderated' | 'general_speakers' | 'other'

export type CrisisItemType =
  | 'directive'
  | 'personal_directive'
  | 'crisis_note'
  | 'communique'
  | 'press_release'
  | 'working_paper'
  | 'draft_resolution'
  | 'amendment'

export type CrisisStage =
  | 'submitted'
  | 'frontroom_check'
  | 'in_backroom'
  | 'response_ready'
  | 'released'
  | 'declined'

export type GaPaperStage =
  | 'submitted'
  | 'chair_review'
  | 'on_floor'
  | 'voting'
  | 'passed'
  | 'failed_or_withdrawn'

export type CrisisDecision = 'pending' | 'accepted' | 'partially_accepted' | 'declined'
export type TimelineStatus = 'planned' | 'ready' | 'released' | 'skipped'

export interface Conference {
  id: string
  name: string
  created_at: string
}

export interface Committee {
  id: string
  conference_id: string
  name: string
  type: CommitteeType
  scoring_mode: ScoringMode
  doc_url: string | null
}

export interface Delegation {
  id: string
  committee_id: string
  name: string
  delegate_name: string | null
  school: string | null
  portfolio: string | null
  removed_at: string | null
}

export interface Session {
  id: string
  committee_id: string
  label: string
  started_at: string
}

export interface Attendance {
  session_id: string
  delegation_id: string
  status: AttendanceStatus
}

export interface Motion {
  id: string
  committee_id: string
  session_id: string
  proposer_id: string | null
  type: MotionType
  duration_sec: number | null
  speaker_time_sec: number | null
  sort_order: number
  status: MotionStatus
}

export interface VoteTally {
  id: string
  motion_id: string
  votes_for: number
  votes_against: number
  abstain: number
  present_and_voting: number
  corrected_from: string | null
  entered_by: string
  created_at: string
}

export interface Activity {
  id: string
  committee_id: string
  motion_id: string | null
  kind: ActivityKind
  title: string
  slot_count: number | null
  speaker_time_sec: number | null
}

export interface QueueEntry {
  id: string
  activity_id: string
  slot: number
  delegation_id: string
  spoken: boolean
  skipped: boolean
}

export interface ClockState {
  committee_id: string
  operator_id: string | null
  speaker_name: string | null
  /** Epoch ms when the clock hits zero while running. */
  end_at: number | null
  /** Remaining ms while paused. */
  remaining_ms: number
  running: boolean
  updated_at: number
}

export interface Score {
  id: string
  committee_id: string
  activity_id: string
  delegation_id: string
  author_id: string
  /** null = blank, distinct from 0. */
  value: number | null
  note: string | null
  updated_at: string
}

export interface CrisisItem {
  id: string
  committee_id: string
  type: CrisisItemType
  delegation_id: string | null
  stage: CrisisStage | GaPaperStage
  priority: 'low' | 'normal' | 'urgent'
  owner_id: string | null
  decision: CrisisDecision
  text: string
  stage_entered_at: string
}

export interface TimelineEvent {
  id: string
  committee_id: string
  title: string
  arc: string | null
  status: TimelineStatus
  sort_order: number
}

export interface FeedEntry {
  id: string
  committee_id: string
  actor_id: string
  actor_role: StaffRole
  kind: 'floor' | 'pipeline' | 'timeline' | 'announcement'
  text: string
  created_at: string
}
