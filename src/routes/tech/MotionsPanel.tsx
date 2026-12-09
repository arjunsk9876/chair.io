import { useState } from 'react'
import { PositionSearch } from '../../components/PositionSearch'
import { btn, iconBtn, inputCls, NumberField, Panel } from '../../components/ui'
import { motionSummary, speakerSlots } from '../../lib/caucus'
import { useActor } from '../../hooks/useActor'
import { withFeed, type CommitteeState } from '../../lib/committeeState'
import {
  addMotion,
  clearSettled,
  correctVote,
  moveMotion,
  pending,
  recordVote,
  removeMotion,
  returnToFloor,
  tallyResult,
  type FloorMotion,
  type MotionKind,
  type Tally,
} from '../../lib/motions'
import type { Position } from '../../lib/roster'
import { newCaucus } from '../../lib/speakers'
import type { Rule } from '../../lib/voting'

interface Props {
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
  nameOf: (id: string | null) => string | null
  attendanceVoting: number
  /** Loads a countdown on the projector clock, paused. */
  showSpeaker: (name: string | null, seconds: number) => void
}

const kindLabel: Record<MotionKind, string> = {
  moderated: 'Moderated',
  unmoderated: 'Unmoderated',
  other: 'Other',
}

function describe(
  m: Pick<FloorMotion, 'proposerId' | 'kind' | 'durationSec' | 'speakerSec' | 'label'>,
  nameOf: Props['nameOf'],
) {
  const base = motionSummary(nameOf(m.proposerId) ?? 'Chair', kindLabel[m.kind], m.durationSec, m.speakerSec)
  return m.label ? `${base} · ${m.label}` : base
}

function MotionForm({ positions, onAdd }: { positions: Position[]; onAdd: (m: Parameters<typeof addMotion>[1]) => void }) {
  const [proposer, setProposer] = useState<Position | null>(null)
  const [kind, setKind] = useState<MotionKind>('moderated')
  const [label, setLabel] = useState('')
  const [min, setMin] = useState(9)
  const [sec, setSec] = useState(30)
  const timed = kind !== 'other'
  const { slots, leftoverSec } = speakerSlots(min * 60, sec)

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        {proposer ? (
          <div className="flex flex-col text-xs">
            Proposer
            <div className="mt-1 flex items-center gap-2 py-1 text-base">
              {proposer.name}
              <button className={iconBtn} aria-label="Change proposer" onClick={() => setProposer(null)}>
                ×
              </button>
            </div>
          </div>
        ) : (
          <PositionSearch label="Proposer" placeholder="Type and press Enter" positions={positions} onPick={setProposer} />
        )}
        <label className="flex flex-col text-xs">
          Motion type
          <select value={kind} onChange={(e) => setKind(e.target.value as MotionKind)} className={inputCls}>
            <option value="moderated">Moderated caucus</option>
            <option value="unmoderated">Unmoderated caucus</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (kind === 'other' && !label.trim()) return
          onAdd({
            proposerId: proposer?.id ?? null,
            kind,
            label: label.trim(),
            durationSec: timed ? min * 60 : null,
            speakerSec: kind === 'moderated' ? sec : null,
          })
          setProposer(null)
          setLabel('')
        }}
      >
        <label className="flex flex-col text-xs">
          {kind === 'other' ? 'Motion' : 'Topic (optional)'}
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={kind === 'other' ? 'Close debate' : 'Climate finance'}
            className={inputCls}
          />
        </label>
        {timed && (
          <div className="flex items-end gap-3">
            <NumberField label="Minutes" value={min} onChange={setMin} />
            {kind === 'moderated' && <NumberField label="Speaker sec" value={sec} onChange={setSec} />}
            {kind === 'moderated' && (
              <span className="pb-1 text-sm">
                {slots} slots
                {leftoverSec > 0 && <span className="text-amber-600"> · {leftoverSec}s left over</span>}
              </span>
            )}
          </div>
        )}
        <button className={btn}>Add motion</button>
      </form>
    </div>
  )
}

function TallyForm({
  attendanceVoting,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  attendanceVoting: number
  initial?: Tally | null
  submitLabel: string
  onSubmit: (t: Tally) => void
  onCancel: () => void
}) {
  const [votesFor, setFor] = useState(initial?.votesFor ?? 0)
  const [against, setAgainst] = useState(initial?.against ?? 0)
  const [abstain, setAbstain] = useState(initial?.abstain ?? 0)
  const [present, setPresent] = useState(initial?.presentAndVoting ?? attendanceVoting)
  const [rule, setRule] = useState<Rule>(initial?.rule ?? 'simple')
  const t = { votesFor, against, abstain, presentAndVoting: present, rule }
  const { thresholds: th, passed } = tallyResult(t)
  const needed = rule === 'simple' ? th.simpleMajority : th.twoThirds

  return (
    <form
      className="mt-2 flex flex-col gap-2 rounded bg-zinc-50 p-3 dark:bg-zinc-900"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ ...t, at: Date.now() })
      }}
    >
      <div className="flex flex-wrap gap-3">
        <NumberField label="For" value={votesFor} onChange={setFor} />
        <NumberField label="Against" value={against} onChange={setAgainst} />
        <NumberField label="Abstain" value={abstain} onChange={setAbstain} />
        <NumberField label="Present and voting" value={present} onChange={setPresent} />
        <label className="flex flex-col text-xs">
          Needs
          <select value={rule} onChange={(e) => setRule(e.target.value as Rule)} className={inputCls}>
            <option value="simple">Simple majority</option>
            <option value="two_thirds">Two-thirds</option>
          </select>
        </label>
      </div>
      <p className="text-sm">
        Denominator {th.denominator} · needs {needed} ·{' '}
        <strong className={passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}>
          {passed ? 'Passes' : 'Fails'}
        </strong>
      </p>
      <div className="flex gap-2">
        <button className={btn}>{submitLabel}</button>
        <button type="button" className={btn} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function MotionsPanel({ state, update, nameOf, attendanceVoting, showSpeaker }: Props) {
  const actor = useActor()
  const [voting, setVoting] = useState<string | null>(null)
  const [correcting, setCorrecting] = useState<string | null>(null)
  const queue = pending(state.motions)
  const settled = state.motions.filter((m) => m.status !== 'pending')

  /** A passed motion becomes the business: open its caucus or load its countdown. */
  const startBusiness = (m: FloorMotion) => {
    if (m.kind === 'moderated' && m.durationSec && m.speakerSec) {
      const title = m.label || motionSummary(nameOf(m.proposerId) ?? 'Chair', 'Moderated', m.durationSec, m.speakerSec)
      update((s) =>
        withFeed({ ...s, caucus: newCaucus(m.id, title, m.durationSec!, m.speakerSec!) }, actor, 'floor', `Opened moderated caucus: ${title}`),
      )
      showSpeaker(null, m.speakerSec)
    } else if (m.kind === 'unmoderated' && m.durationSec) {
      update((s) => withFeed(s, actor, 'floor', `Unmoderated caucus: ${m.durationSec! / 60} min`))
      showSpeaker('Unmoderated caucus', m.durationSec)
    }
  }

  const vote = (id: string, t: Tally) => {
    const r = recordVote(state.motions, id, t)
    const m = state.motions.find((x) => x.id === id)
    const text = `${r.passed ? 'Passed' : 'Failed'} ${t.votesFor}–${t.against}–${t.abstain}: ${m ? describe(m, nameOf) : 'motion'}`
    update((s) => withFeed({ ...s, motions: r.motions }, actor, 'floor', text))
    setVoting(null)
    if (r.passed) startBusiness(r.passed)
  }

  const statusStyle: Record<FloorMotion['status'], string> = {
    pending: '',
    passed: 'text-emerald-700 dark:text-emerald-400',
    failed: 'text-red-600',
    not_voted: 'text-zinc-400',
  }

  return (
    <Panel
      title="Motions"
      actions={
        settled.length > 0 && (
          <button className={btn} onClick={() => update((s) => ({ ...s, motions: clearSettled(s.motions) }))}>
            Clear voted
          </button>
        )
      }
    >
      <MotionForm
        positions={state.positions}
        onAdd={(m) =>
          update((s) => withFeed({ ...s, motions: addMotion(s.motions, m) }, actor, 'floor', `Motion entered: ${describe(m, nameOf)}`))
        }
      />

      <ol className="mt-4 divide-y text-sm dark:divide-zinc-800" aria-label="Motions on the floor">
        {queue.length === 0 && <li className="py-2 text-zinc-500">No motions on the floor</li>}
        {queue.map((m, i) => (
          <li key={m.id} className="py-2">
            <div className="flex items-center gap-2">
              <span className="w-5 text-right text-zinc-400">{i + 1}</span>
              <span className="flex-1">{describe(m, nameOf)}</span>
              <button className={iconBtn} aria-label={`Move motion ${i + 1} up`} disabled={i === 0}
                onClick={() => update((s) => ({ ...s, motions: moveMotion(s.motions, m.id, -1) }))}>↑</button>
              <button className={iconBtn} aria-label={`Move motion ${i + 1} down`} disabled={i === queue.length - 1}
                onClick={() => update((s) => ({ ...s, motions: moveMotion(s.motions, m.id, 1) }))}>↓</button>
              <button className={iconBtn} aria-label={`Remove motion ${i + 1}`}
                onClick={() => update((s) => ({ ...s, motions: removeMotion(s.motions, m.id) }))}>×</button>
              <button className={btn} onClick={() => setVoting(voting === m.id ? null : m.id)}>
                Vote
              </button>
            </div>
            {voting === m.id && (
              <TallyForm
                attendanceVoting={attendanceVoting}
                submitLabel="Record vote"
                onSubmit={(t) => vote(m.id, t)}
                onCancel={() => setVoting(null)}
              />
            )}
          </li>
        ))}
      </ol>

      {settled.length > 0 && (
        <ul className="mt-3 divide-y border-t text-sm dark:divide-zinc-800 dark:border-zinc-800" aria-label="Voted motions">
          {settled.map((m) => (
            <li key={m.id} className="py-2">
              <div className="flex items-center gap-2">
                <span className={`w-20 text-xs font-medium uppercase ${statusStyle[m.status]}`}>
                  {m.status.replace('_', ' ')}
                </span>
                <span className="flex-1">{describe(m, nameOf)}</span>
                {m.tally && (
                  <span className="text-xs text-zinc-500">
                    {m.tally.votesFor}–{m.tally.against}–{m.tally.abstain}
                    {m.corrections.length > 0 && ' (corrected)'}
                  </span>
                )}
                {m.tally && (
                  <button className={iconBtn} onClick={() => setCorrecting(correcting === m.id ? null : m.id)}>
                    Correct
                  </button>
                )}
                {m.status === 'not_voted' && (
                  <button className={iconBtn}
                    onClick={() =>
                      update((s) => withFeed({ ...s, motions: returnToFloor(s.motions, m.id) }, actor, 'floor', `Returned to floor: ${describe(m, nameOf)}`))
                    }>
                    Return to floor
                  </button>
                )}
              </div>
              {correcting === m.id && (
                <TallyForm
                  attendanceVoting={attendanceVoting}
                  initial={m.tally}
                  submitLabel="Save correction"
                  onSubmit={(t) => {
                    const wasPassed = m.status === 'passed'
                    const next = correctVote(state.motions, m.id, t)
                    update((s) =>
                      withFeed({ ...s, motions: next }, actor, 'floor', `Corrected tally to ${t.votesFor}–${t.against}–${t.abstain}: ${describe(m, nameOf)}`),
                    )
                    setCorrecting(null)
                    const now = next.find((x) => x.id === m.id)
                    if (!wasPassed && now?.status === 'passed') startBusiness(now)
                  }}
                  onCancel={() => setCorrecting(null)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
