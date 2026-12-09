import { useId, useState } from 'react'
import { searchPositions, type Position } from '../lib/roster'

interface Props {
  label: string
  positions: Position[]
  onPick: (p: Position) => void
  placeholder?: string
  /** Hide positions that cannot be picked right now (already queued, etc.). */
  exclude?: (p: Position) => boolean
}

/** Type a few letters, press Enter to take the first match. */
export function PositionSearch({ label, positions, onPick, placeholder, exclude }: Props) {
  const [query, setQuery] = useState('')
  const listId = useId()
  const matches = searchPositions(positions, query)
    .filter((p) => !exclude?.(p))
    .slice(0, 8)

  const pick = (p: Position) => {
    onPick(p)
    setQuery('')
  }

  return (
    <form
      className="relative"
      onSubmit={(e) => {
        e.preventDefault()
        if (matches[0]) pick(matches[0])
      }}
    >
      <label className="flex flex-col text-xs text-zinc-500">
        {label}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-controls={listId}
          autoComplete="off"
          className="mt-1 rounded border px-2 py-1 text-base text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </label>
      {query && (
        <ul
          id={listId}
          className="absolute z-10 mt-1 w-full rounded border bg-white text-sm shadow dark:border-zinc-700 dark:bg-zinc-900"
        >
          {matches.length === 0 && <li className="p-2 text-zinc-500">No match</li>}
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="w-full p-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                onClick={() => pick(p)}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
