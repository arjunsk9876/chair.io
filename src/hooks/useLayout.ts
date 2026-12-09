import { useCallback, useEffect, useState } from 'react'

// Personal workspace layout, saved on this device only. Changing it never affects
// anyone else's screen.

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value])
  return [value, setValue] as const
}

export function useCollapsed(id: string) {
  return useStored<boolean>(`chairio:layout:collapsed:${id}`, false)
}

/** Panel order for a workspace. New panels are appended; removed ones are dropped. */
export function usePanelOrder(workspace: string, ids: string[]) {
  const [stored, setStored] = useStored<string[]>(`chairio:layout:order:${workspace}`, ids)
  const order = [...stored.filter((id) => ids.includes(id)), ...ids.filter((id) => !stored.includes(id))]

  const move = useCallback(
    (id: string, delta: -1 | 1) => {
      const i = order.indexOf(id)
      const j = i + delta
      if (i === -1 || j < 0 || j >= order.length) return
      const next = [...order]
      ;[next[i], next[j]] = [next[j], next[i]]
      setStored(next)
    },
    [order, setStored],
  )

  return { order, move, reset: () => setStored(ids) }
}
