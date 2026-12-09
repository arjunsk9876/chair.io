import { useMemo, useRef, useState } from 'react'

// TODO(milestone 4): load delegations, activities and scores from Supabase; individual/shared modes.
const demoDelegations = ['Argentina', 'Brazil', 'Canada', 'China', 'France', 'Germany', 'India', 'Japan']
const demoActivities = ['Mod 1: Climate finance', 'Unmod 1', 'Mod 2: Debt relief']

type Cell = { score: number | null; note: string }
const cellKey = (d: string, a: string) => `${d}::${a}`

export function ChairDashboard() {
  const [query, setQuery] = useState('')
  const [current, setCurrent] = useState(demoActivities[demoActivities.length - 1])
  const [cells, setCells] = useState<Record<string, Cell>>({})
  const [open, setOpen] = useState<string | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)

  const matches = useMemo(
    () => demoDelegations.filter((d) => d.toLowerCase().startsWith(query.toLowerCase())),
    [query],
  )

  const openDelegation = (d: string) => {
    setOpen(d)
    setQuery('')
    queueMicrotask(() => noteRef.current?.focus())
  }

  const cell = open ? cells[cellKey(open, current)] ?? { score: null, note: '' } : null
  const update = (patch: Partial<Cell>) =>
    open &&
    setCells((c) => ({ ...c, [cellKey(open, current)]: { ...(c[cellKey(open, current)] ?? { score: null, note: '' }), ...patch } }))

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="overflow-auto rounded border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 bg-white p-2 text-left dark:bg-zinc-950">Delegation</th>
              {demoActivities.map((a) => (
                <th
                  key={a}
                  onClick={() => setCurrent(a)}
                  className={`cursor-pointer p-2 text-left font-medium ${a === current ? 'bg-sky-50 dark:bg-sky-950' : ''}`}
                >
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {demoDelegations.map((d) => (
              <tr key={d} className="border-t border-zinc-100 dark:border-zinc-900">
                <th
                  scope="row"
                  className="sticky left-0 bg-white p-2 text-left font-normal dark:bg-zinc-950"
                >
                  <button className="hover:underline" onClick={() => openDelegation(d)}>
                    {d}
                  </button>
                </th>
                {demoActivities.map((a) => {
                  const c = cells[cellKey(d, a)]
                  return (
                    <td key={a} className={`p-2 ${a === current ? 'bg-sky-50 dark:bg-sky-950' : ''}`}>
                      {c?.score ?? ''}
                      {c?.note ? ' ✎' : ''}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <aside className="flex flex-col gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (matches[0]) openDelegation(matches[0])
          }}
        >
          <label className="flex flex-col text-xs text-zinc-500">
            Find delegation
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type “Bra” and press Enter"
              className="mt-1 rounded border px-2 py-1 text-base text-inherit dark:border-zinc-700 dark:bg-zinc-900"
            />
          </label>
          {query && (
            <ul className="mt-1 rounded border text-sm dark:border-zinc-700">
              {matches.map((m) => (
                <li key={m}>
                  <button type="button" className="w-full p-1 text-left" onClick={() => openDelegation(m)}>
                    {m}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>

        {open && cell && (
          <div className="rounded border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="font-medium">{open}</div>
            <div className="mb-2 text-xs text-zinc-500">{current}</div>
            <label className="flex flex-col text-xs">
              Score (blank ≠ 0)
              <input
                type="number"
                min={0}
                max={10}
                value={cell.score ?? ''}
                onChange={(e) => update({ score: e.target.value === '' ? null : Number(e.target.value) })}
                className="mt-1 w-20 rounded border px-2 py-1 text-base dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <label className="mt-2 flex flex-col text-xs">
              Note
              <textarea
                ref={noteRef}
                value={cell.note}
                onChange={(e) => update({ note: e.target.value })}
                rows={4}
                className="mt-1 rounded border px-2 py-1 text-base dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
          </div>
        )}
      </aside>
    </div>
  )
}
