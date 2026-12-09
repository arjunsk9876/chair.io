import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { btn, inputCls, NumberField, Panel } from '../components/ui'
import { useClock } from '../hooks/useClock'
import { useCommitteeContext } from '../hooks/useCommittee'
import { usePanelOrder } from '../hooks/useLayout'
import { formatClock } from '../lib/caucus'
import * as clock from '../lib/clock'
import { countAttendance } from '../lib/roster'
import { thresholds } from '../lib/voting'
import { CaucusPanel } from './tech/CaucusPanel'
import { DocumentsPanel } from './tech/DocumentsPanel'
import { MotionsPanel } from './tech/MotionsPanel'
import { SpeakersListPanel } from './tech/SpeakersListPanel'

function ClockPanel({
  committeeId,
  timer,
}: {
  committeeId: string
  timer: ReturnType<typeof useClock>
}) {
  const { state, remaining, apply } = timer
  const [speakerSec, setSpeakerSec] = useState(30)
  const [speaker, setSpeaker] = useState('')

  return (
    <Panel title="Timer">
      <div className="mb-2 text-sm">{state.speaker_name ?? 'No speaker'}</div>
      <div className="mb-4 font-mono text-5xl tabular-nums">{formatClock(remaining)}</div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={btn} onClick={() => apply((c) => clock.start(c))}>
          Start
        </button>
        <button className={btn} onClick={() => apply((c) => clock.pause(c))}>
          Pause
        </button>
        <button className={btn} onClick={() => apply((c) => clock.reset(c, speakerSec * 1000))}>
          Reset
        </button>
        <a className={btn} href={`/projector/${committeeId}`} target="chairio-projector" rel="noopener">
          Open projector timer
        </a>
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          apply((c) => clock.setSpeaker(c, speaker || null, speakerSec * 1000))
          setSpeaker('')
        }}
      >
        <label className="flex flex-col text-xs">
          Next speaker
          <input value={speaker} onChange={(e) => setSpeaker(e.target.value)} className={inputCls} />
        </label>
        <NumberField label="Speaker sec" value={speakerSec} onChange={setSpeakerSec} />
        <button className={btn}>Set speaker</button>
      </form>
    </Panel>
  )
}

function TallyCalculator({ attendanceVoting }: { attendanceVoting: number }) {
  // Starts from present-and-voting in the chair roster; the operator can override.
  const [override, setOverride] = useState<number | null>(null)
  const [abstain, setAbstain] = useState(0)
  const present = override ?? attendanceVoting
  const t = thresholds(present, abstain)
  return (
    <Panel title="Tally calculator">
      <div className="mb-3 flex items-end gap-3">
        <NumberField label="Present and voting" value={present} onChange={setOverride} />
        <NumberField label="Abstentions" value={abstain} onChange={setAbstain} />
        {override !== null && (
          <button className="pb-1 text-xs underline" onClick={() => setOverride(null)}>
            Use attendance ({attendanceVoting})
          </button>
        )}
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <dt className="text-zinc-500">Denominator</dt>
        <dt className="text-zinc-500">Simple majority</dt>
        <dt className="text-zinc-500">Two-thirds</dt>
        <dd className="text-2xl font-semibold">{t.denominator}</dd>
        <dd className="text-2xl font-semibold">{t.simpleMajority}</dd>
        <dd className="text-2xl font-semibold">{t.twoThirds}</dd>
      </dl>
    </Panel>
  )
}

export function TechWorkspace() {
  const { committeeId = 'demo' } = useParams()
  const timer = useClock(committeeId)
  const { state, update, nameOf } = useCommitteeContext()
  const showSpeaker = (name: string | null, seconds: number) =>
    timer.apply((c) => clock.setSpeaker(c, name, seconds * 1000))
  const voting = countAttendance(state.positions, state.attendance).present_and_voting
  const [arranging, setArranging] = useState(false)

  const panels: Record<string, { label: string; node: ReactNode }> = {
    timer: { label: 'Timer', node: <ClockPanel committeeId={committeeId} timer={timer} /> },
    motions: {
      label: 'Motions',
      node: <MotionsPanel state={state} update={update} nameOf={nameOf} attendanceVoting={voting} showSpeaker={showSpeaker} />,
    },
    caucus: { label: 'Moderated caucus', node: <CaucusPanel state={state} update={update} nameOf={nameOf} showSpeaker={showSpeaker} /> },
    gsl: { label: 'General speakers list', node: <SpeakersListPanel state={state} update={update} nameOf={nameOf} showSpeaker={showSpeaker} /> },
    tally: { label: 'Tally calculator', node: <TallyCalculator attendanceVoting={voting} /> },
    documents: { label: 'Documents and projector', node: <DocumentsPanel committeeId={committeeId} state={state} update={update} /> },
  }
  const { order, move, reset } = usePanelOrder('tech', Object.keys(panels))

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end gap-2 text-xs">
        <button className="underline" onClick={() => setArranging((a) => !a)} aria-pressed={arranging}>
          {arranging ? 'Done arranging' : 'Arrange panels'}
        </button>
        {arranging && (
          <button className="underline" onClick={reset}>
            Reset layout
          </button>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {order.map((id, i) => (
          <div key={id} className="flex flex-col gap-1">
            {arranging && (
              <div className="flex items-center gap-1 text-xs text-zinc-500">
                {panels[id].label}
                <button className="ml-auto rounded border px-2 dark:border-zinc-700" aria-label={`Move ${panels[id].label} earlier`} disabled={i === 0} onClick={() => move(id, -1)}>
                  ←
                </button>
                <button className="rounded border px-2 dark:border-zinc-700" aria-label={`Move ${panels[id].label} later`} disabled={i === order.length - 1} onClick={() => move(id, 1)}>
                  →
                </button>
              </div>
            )}
            {panels[id].node}
          </div>
        ))}
      </div>
    </div>
  )
}
