import { useEffect, useState } from 'react'
import { btn, iconBtn, inputCls, Panel } from '../../components/ui'
import { useActor } from '../../hooks/useActor'
import { withFeed, type CommitteeState } from '../../lib/committeeState'
import { openBusiness, RESOLUTION_LABEL, safeUrl, type ResolutionStatus } from '../../lib/links'

interface Props {
  committeeId: string
  state: CommitteeState
  update: (fn: (s: CommitteeState) => CommitteeState) => void
}

function LinkField({
  label,
  value,
  onSave,
}: {
  label: string
  value: string
  onSave: (url: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState(false)
  useEffect(() => setDraft(value), [value])
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft.trim()) return onSave('')
        const url = safeUrl(draft)
        setError(!url)
        if (url) onSave(url)
      }}
    >
      <label className="flex flex-1 flex-col text-xs">
        {label}
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="https://docs.google.com/…" className={inputCls} />
      </label>
      <button className={btn}>Save</button>
      {error && <span role="alert" className="pb-1 text-xs text-red-600">Not a web link</span>}
    </form>
  )
}

const checks = [
  'Projector laptop on an extended display (not mirrored)',
  'Committee Doc window on one half of the projector',
  'Projector timer window on the other half',
  'Google Docs Offline turned on and this Doc available offline',
  'Doc is room-facing: nothing private typed in it',
]

function DisplayCheck({ committeeId }: { committeeId: string }) {
  const key = `chairio:display-check:${committeeId}`
  const [done, setDone] = useState<boolean[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]') as boolean[]
    } catch {
      return []
    }
  })
  useEffect(() => localStorage.setItem(key, JSON.stringify(done)), [key, done])
  // Chromium reports whether a second screen is attached.
  const extended = (window.screen as Screen & { isExtended?: boolean }).isExtended
  const count = checks.filter((_, i) => done[i]).length

  return (
    <details className="mt-4 rounded border border-zinc-200 p-3 text-sm dark:border-zinc-800">
      <summary className="cursor-pointer font-medium">
        Display setup check ({count}/{checks.length})
      </summary>
      <p className="mt-2 text-xs text-zinc-500">
        Second display: {extended === undefined ? 'unknown in this browser' : extended ? 'detected' : 'not detected'}
      </p>
      <ul className="mt-2 space-y-1">
        {checks.map((c, i) => (
          <li key={c}>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={!!done[i]}
                onChange={(e) => setDone((d) => checks.map((_, j) => (j === i ? e.target.checked : !!d[j])))}
                className="mt-1"
              />
              {c}
            </label>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Room-facing Doc, Slides handoff, resolution links and the projector setup check. */
export function DocumentsPanel({ committeeId, state, update }: Props) {
  const actor = useActor()
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  const open = openBusiness(state.resolutions)

  return (
    <Panel title="Documents and projector">
      <div className="flex flex-col gap-3">
        <LinkField label="Committee Doc (room-facing)" value={state.docUrl} onSave={(docUrl) => update((s) => ({ ...s, docUrl }))} />
        <div className="flex flex-wrap gap-2">
          {state.docUrl ? (
            <a className={btn} href={state.docUrl} target="chairio-doc" rel="noopener noreferrer">
              Open committee Doc
            </a>
          ) : (
            <span className="text-xs text-zinc-500">Save the committee Doc link to open it here.</span>
          )}
          <a className={btn} href={`/projector/${committeeId}`} target="chairio-projector" rel="noopener">
            Open projector timer
          </a>
        </div>

        <LinkField label="Crisis update Slides" value={state.slidesUrl} onSave={(slidesUrl) => update((s) => ({ ...s, slidesUrl }))} />
        {state.slidesUrl && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              className={btn}
              href={state.slidesUrl}
              target="chairio-slides"
              rel="noopener noreferrer"
              onClick={() => update((s) => withFeed(s, actor, 'timeline', 'Presenting crisis update Slides'))}
            >
              Present Slides
            </a>
            <span className="text-xs text-zinc-500">
              The timer keeps running in its own window. Close Slides to return to the Doc and timer.
            </span>
          </div>
        )}
      </div>

      <h3 className="mt-4 mb-2 text-xs font-semibold text-zinc-500">
        Resolutions {open.length > 0 && <span className="font-normal">· {open.length} unfinished</span>}
      </h3>
      <ul className="divide-y text-sm dark:divide-zinc-800" aria-label="Resolutions">
        {state.resolutions.length === 0 && <li className="py-2 text-zinc-500">No resolutions linked</li>}
        {state.resolutions.map((r) => (
          <li key={r.id} className="flex items-center gap-2 py-1.5">
            <a className="flex-1 underline" href={r.url} target="_blank" rel="noopener noreferrer">
              {r.title}
            </a>
            <label className="sr-only" htmlFor={`res-${r.id}`}>Status of {r.title}</label>
            <select
              id={`res-${r.id}`}
              value={r.status}
              onChange={(e) => {
                const status = e.target.value as ResolutionStatus
                update((s) =>
                  withFeed(
                    { ...s, resolutions: s.resolutions.map((x) => (x.id === r.id ? { ...x, status } : x)) },
                    actor,
                    'floor',
                    `${r.title}: ${RESOLUTION_LABEL[status]}`,
                  ),
                )
              }}
              className="rounded border px-1 py-0.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
            >
              {(Object.keys(RESOLUTION_LABEL) as ResolutionStatus[]).map((st) => (
                <option key={st} value={st}>{RESOLUTION_LABEL[st]}</option>
              ))}
            </select>
            <button className={iconBtn} aria-label={`Remove ${r.title}`}
              onClick={() => update((s) => ({ ...s, resolutions: s.resolutions.filter((x) => x.id !== r.id) }))}>×</button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          const safe = safeUrl(url)
          setError(!safe)
          if (!title.trim() || !safe) return
          update((s) => ({
            ...s,
            resolutions: [...s.resolutions, { id: crypto.randomUUID(), title: title.trim(), url: safe, status: 'drafting' }],
          }))
          setTitle('')
          setUrl('')
        }}
      >
        <label className="flex flex-col text-xs">
          Resolution
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="DR 1.1" className={inputCls} />
        </label>
        <label className="flex flex-col text-xs">
          Link
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className={inputCls} />
        </label>
        <button className={`${btn} self-end`}>Add</button>
        {error && <span role="alert" className="text-xs text-red-600">Not a web link</span>}
      </form>

      <DisplayCheck committeeId={committeeId} />
    </Panel>
  )
}
