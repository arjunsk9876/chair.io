import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { useClock } from '../hooks/useClock'
import * as clock from '../lib/clock'
import { formatClock, speakerSlots } from '../lib/caucus'
import { thresholds } from '../lib/voting'

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="mb-3 text-sm font-semibold text-zinc-500">{title}</h2>
      {children}
    </section>
  )
}

function NumberField(props: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex flex-col text-xs">
      {props.label}
      <input
        type="number"
        min={0}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="mt-1 w-24 rounded border px-2 py-1 text-base dark:border-zinc-700 dark:bg-zinc-900"
      />
    </label>
  )
}

function ClockControls({ committeeId }: { committeeId: string }) {
  const { state, remaining, apply } = useClock(committeeId)
  const [speakerSec, setSpeakerSec] = useState(30)
  const [speaker, setSpeaker] = useState('')
  const btn = 'rounded border px-3 py-1 dark:border-zinc-700'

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
        <a
          className={btn}
          href={`/projector/${committeeId}`}
          target="chairio-projector"
          rel="noopener"
        >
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
          <input
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
            className="mt-1 rounded border px-2 py-1 text-base dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <NumberField label="Speaker sec" value={speakerSec} onChange={setSpeakerSec} />
        <button className={btn}>Set speaker</button>
      </form>
    </Panel>
  )
}

function TallyCalculator() {
  const [present, setPresent] = useState(50)
  const [abstain, setAbstain] = useState(0)
  const t = thresholds(present, abstain)
  return (
    <Panel title="Tally calculator">
      <div className="mb-3 flex gap-3">
        <NumberField label="Present and voting" value={present} onChange={setPresent} />
        <NumberField label="Abstentions" value={abstain} onChange={setAbstain} />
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

function SlotPreview() {
  const [min, setMin] = useState(9)
  const [sec, setSec] = useState(30)
  const { slots, leftoverSec } = speakerSlots(min * 60, sec)
  return (
    <Panel title="Moderated caucus slots">
      <div className="mb-3 flex gap-3">
        <NumberField label="Total minutes" value={min} onChange={setMin} />
        <NumberField label="Speaker seconds" value={sec} onChange={setSec} />
      </div>
      <p className="text-sm">
        <span className="text-2xl font-semibold">{slots}</span> slots
        {leftoverSec > 0 && <span className="text-amber-600"> · {leftoverSec}s left over</span>}
      </p>
    </Panel>
  )
}

export function TechWorkspace() {
  const { committeeId = 'demo' } = useParams()
  // TODO(milestone 3): motion entry and ordering, moderated queue, general speakers list.
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ClockControls committeeId={committeeId} />
      <TallyCalculator />
      <SlotPreview />
    </div>
  )
}
