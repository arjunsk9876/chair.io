import { useCallback, useState } from 'react'

// Until Google sign-in is wired up, each device remembers who is using it so changes
// carry an author.
const KEY = 'chairio:staff-name'

export function useStaffName() {
  const [name, setNameState] = useState(() => localStorage.getItem(KEY) ?? '')
  const setName = useCallback((next: string) => {
    const trimmed = next.trim()
    localStorage.setItem(KEY, trimmed)
    setNameState(trimmed)
  }, [])
  return [name, setName] as const
}
