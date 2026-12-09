import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { btn, inputCls } from '../../components/ui'
import { KIND_LABEL } from '../../lib/committees'
import type { CommitteeKind } from '../../lib/pipeline'
import {
  createConference,
  createRemoteCommittee,
  listCommittees,
  listConferences,
  type Conference,
  type RemoteCommittee,
} from '../../lib/sync/account'
import { Flags } from '../ConferenceHome'

/** Conferences and committees in the database that the signed-in person can open. */
export function SharedCommittees({ userId }: { userId: string }) {
  const [conferences, setConferences] = useState<Conference[] | null>(null)
  const [committees, setCommittees] = useState<RemoteCommittee[]>([])
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [confs, comms] = await Promise.all([listConferences(userId), listCommittees()])
      setConferences(confs)
      setCommittees(comms)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (!conferences) return <p className="mb-6 text-sm text-zinc-500">{error || 'Loading your conferences…'}</p>

  return (
    <section className="mb-8 space-y-4" aria-label="Shared committees">
      {error && (
        <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-900 dark:bg-red-950 dark:text-red-100">
          {error}
        </p>
      )}
      {conferences.length === 0 && committees.length === 0 && (
        <p className="text-sm text-zinc-500">
          You're not on any conference yet. Create one below, or ask a chair to invite this email.
        </p>
      )}
      {conferences.map((conf) => (
        <div key={conf.id}>
          <h2 className="mb-2 text-sm font-medium text-zinc-500">{conf.name}</h2>
          <CommitteeList committees={committees.filter((c) => c.conference_id === conf.id)} />
          {conf.leader && (
            <AddCommittee onAdd={(name, kind) => run(() => createRemoteCommittee(conf.id, name, kind))} />
          )}
        </div>
      ))}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const input = e.currentTarget.elements.namedItem('conference') as HTMLInputElement
          const name = input.value.trim()
          if (!name) return
          input.value = ''
          void run(() => createConference(name))
        }}
      >
        <label className="flex flex-1 flex-col text-xs">
          New conference
          <input name="conference" placeholder="Model UN 2027" className={inputCls} />
        </label>
        <button className={btn}>Create conference</button>
      </form>
    </section>
  )
}

function CommitteeList({ committees }: { committees: RemoteCommittee[] }) {
  if (!committees.length) return <p className="mb-2 text-sm text-zinc-500">No committees yet.</p>
  return (
    <ul className="mb-2 divide-y rounded border dark:divide-zinc-800 dark:border-zinc-800">
      {committees.map((c) => (
        <li key={c.id} className="flex flex-col gap-2 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium">{c.name}</div>
              <div className="text-xs text-zinc-500">{KIND_LABEL[c.kind]}</div>
            </div>
            <div className="flex gap-3 text-sm">
              <Link className="underline" to={`/c/${c.id}/chair`}>Chair</Link>
              <Link className="underline" to={`/c/${c.id}/tech`}>Tech</Link>
              <Link className="underline" to={`/c/${c.id}/backroom`}>Backroom</Link>
              <Link className="underline" to={`/c/${c.id}/helper`}>Helper</Link>
            </div>
          </div>
          <Flags id={c.id} />
        </li>
      ))}
    </ul>
  )
}

function AddCommittee({ onAdd }: { onAdd: (name: string, kind: CommitteeKind) => Promise<void> }) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CommitteeKind>('general_assembly')
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        void onAdd(name.trim(), kind).then(() => setName(''))
      }}
    >
      <label className="flex flex-1 flex-col text-xs">
        Committee name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="UN Security Council" className={inputCls} />
      </label>
      <label className="flex flex-col text-xs">
        Type
        <select value={kind} onChange={(e) => setKind(e.target.value as CommitteeKind)} className={inputCls}>
          {(Object.keys(KIND_LABEL) as CommitteeKind[]).map((k) => (
            <option key={k} value={k}>{KIND_LABEL[k]}</option>
          ))}
        </select>
      </label>
      <button className={btn}>Add committee</button>
    </form>
  )
}
