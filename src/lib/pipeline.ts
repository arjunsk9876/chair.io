// Crisis notes and GA papers move through stages. Any staff member with access can claim,
// move, annotate or decline an item. Every change records who made it and when.

export type CommitteeKind = 'general_assembly' | 'specialized' | 'crisis'

export interface Stage {
  id: string
  label: string
  /** Final stages are not counted as waiting. */
  final?: boolean
  /** Items here longer than the stale limit are highlighted. */
  watched?: boolean
}

export const CRISIS_STAGES: Stage[] = [
  { id: 'submitted', label: 'Submitted' },
  { id: 'frontroom_check', label: 'Frontroom check', watched: true },
  { id: 'in_backroom', label: 'In backroom', watched: true },
  { id: 'response_ready', label: 'Response ready' },
  { id: 'released', label: 'Released', final: true },
  { id: 'declined', label: 'Declined', final: true },
]

export const GA_STAGES: Stage[] = [
  { id: 'submitted', label: 'Submitted' },
  { id: 'chair_review', label: 'Chair review', watched: true },
  { id: 'on_floor', label: 'On the floor' },
  { id: 'voting', label: 'Voting' },
  { id: 'passed', label: 'Passed', final: true },
  { id: 'failed_or_withdrawn', label: 'Failed or withdrawn', final: true },
]

export const CRISIS_TYPES = ['Directive', 'Personal directive', 'Crisis note', 'Communiqué', 'Press release'] as const
export const GA_TYPES = ['Working paper', 'Draft resolution', 'Amendment'] as const

export const stagesFor = (kind: CommitteeKind) => (kind === 'crisis' ? CRISIS_STAGES : GA_STAGES)
export const typesFor = (kind: CommitteeKind): readonly string[] => (kind === 'crisis' ? CRISIS_TYPES : GA_TYPES)

export const STALE_AFTER_MS = 10 * 60 * 1000

export type Priority = 'low' | 'normal' | 'urgent'
export type Decision = 'pending' | 'accepted' | 'partially_accepted' | 'declined'

export interface ItemEvent {
  by: string
  at: number
  text: string
}

export interface PipelineItem {
  id: string
  type: string
  /** Sending delegation or portfolio. */
  fromId: string | null
  title: string
  text: string
  priority: Priority
  stage: string
  stageEnteredAt: number
  owner: string | null
  decision: Decision
  response: string
  /** Notes and every change, oldest first. */
  history: ItemEvent[]
}

export interface NewItem {
  type: string
  fromId: string | null
  title: string
  text: string
  priority: Priority
}

export function addItem(items: PipelineItem[], n: NewItem, by: string, now = Date.now(), id: string = crypto.randomUUID()): PipelineItem[] {
  const item: PipelineItem = {
    ...n,
    id,
    stage: 'submitted',
    stageEnteredAt: now,
    owner: null,
    decision: 'pending',
    response: '',
    history: [{ by, at: now, text: `Logged ${n.type.toLowerCase()}` }],
  }
  return [...items, item]
}

function change(items: PipelineItem[], id: string, by: string, now: number, text: string, patch: (i: PipelineItem) => Partial<PipelineItem>) {
  return items.map((i) =>
    i.id === id ? { ...i, ...patch(i), history: [...i.history, { by, at: now, text }] } : i,
  )
}

export function moveItem(items: PipelineItem[], id: string, stage: Stage, by: string, now = Date.now()) {
  const item = items.find((i) => i.id === id)
  if (!item || item.stage === stage.id) return items
  return change(items, id, by, now, `Moved to ${stage.label}`, () => ({ stage: stage.id, stageEnteredAt: now }))
}

export function claimItem(items: PipelineItem[], id: string, by: string, now = Date.now()) {
  return change(items, id, by, now, 'Claimed', () => ({ owner: by }))
}

export function releaseClaim(items: PipelineItem[], id: string, by: string, now = Date.now()) {
  return change(items, id, by, now, 'Unclaimed', () => ({ owner: null }))
}

const decisionLabel: Record<Decision, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  partially_accepted: 'Partially accepted',
  declined: 'Declined',
}
export const labelForDecision = (d: Decision) => decisionLabel[d]

export function decideItem(items: PipelineItem[], id: string, decision: Decision, by: string, now = Date.now()) {
  return change(items, id, by, now, `Decision: ${decisionLabel[decision]}`, () => ({ decision }))
}

export function setResponse(items: PipelineItem[], id: string, response: string, by: string, now = Date.now()) {
  return change(items, id, by, now, 'Updated response', () => ({ response }))
}

export function addNote(items: PipelineItem[], id: string, text: string, by: string, now = Date.now()) {
  if (!text.trim()) return items
  return change(items, id, by, now, text.trim(), () => ({}))
}

export function isStale(item: PipelineItem, stages: Stage[], now = Date.now()) {
  const stage = stages.find((s) => s.id === item.stage)
  return !!stage?.watched && now - item.stageEnteredAt > STALE_AFTER_MS
}

export function waitingCount(items: PipelineItem[], stages: Stage[]) {
  const finals = new Set(stages.filter((s) => s.final).map((s) => s.id))
  return items.filter((i) => !finals.has(i.stage)).length
}
