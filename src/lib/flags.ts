// What each role sees flagged on the conference home.

import type { CommitteeState } from './committeeState'
import { pending } from './motions'
import { unreviewed } from './observations'
import { isStale, stagesFor } from './pipeline'

export interface Flag {
  role: 'Chair' | 'Tech' | 'Crisis director' | 'Backroom' | 'Frontroom'
  text: string
  count: number
  urgent?: boolean
}

export function flagsFor(state: CommitteeState, now = Date.now()): Flag[] {
  const stages = stagesFor(state.kind)
  const at = (stage: string) => state.pipeline.filter((i) => i.stage === stage)
  const finals = new Set(stages.filter((s) => s.final).map((s) => s.id))
  const openMotions = pending(state.motions).length
  const stale = state.pipeline.filter((i) => isStale(i, stages, now)).length

  const flags: Flag[] = [
    { role: 'Chair', text: 'open motions', count: openMotions },
    { role: 'Chair', text: 'observations to review', count: unreviewed(state.observations).length },
    { role: 'Tech', text: 'motions to order and vote', count: openMotions },
  ]

  if (state.kind === 'crisis') {
    flags.push(
      {
        role: 'Chair',
        text: 'urgent notes',
        count: state.pipeline.filter((i) => i.priority === 'urgent' && !finals.has(i.stage)).length,
        urgent: true,
      },
      { role: 'Crisis director', text: 'responses ready to release', count: at('response_ready').length },
      { role: 'Crisis director', text: 'notes stuck over 10 minutes', count: stale, urgent: true },
      { role: 'Backroom', text: 'notes waiting for a response', count: at('in_backroom').length },
      { role: 'Frontroom', text: 'new submissions to log and route', count: at('submitted').length },
    )
  } else {
    flags.push({ role: 'Chair', text: 'papers needing review', count: at('chair_review').length, urgent: stale > 0 })
  }

  return flags.filter((f) => f.count > 0)
}
