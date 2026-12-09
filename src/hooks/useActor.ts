import { createContext, useContext } from 'react'
import type { Actor } from '../lib/feed'

export const ActorContext = createContext<Actor | null>(null)

/** The signed-in staff member and the workspace they are using in this window. */
export function useActor(): Actor {
  const actor = useContext(ActorContext)
  if (!actor) throw new Error('useActor must be used inside a committee workspace')
  return actor
}

// One id per page load. Not sessionStorage: browsers copy that into windows opened by link.
const SOURCE = crypto.randomUUID()

export const windowSource = () => SOURCE
