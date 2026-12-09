// Links staff paste in (Google Docs, Slides, resolutions). Only http(s) is ever opened,
// so a pasted "javascript:" link cannot run in the app.

export function safeUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

export type ResolutionStatus = 'drafting' | 'submitted' | 'on_floor' | 'passed' | 'failed' | 'unfinished'

export const RESOLUTION_LABEL: Record<ResolutionStatus, string> = {
  drafting: 'Drafting',
  submitted: 'Submitted',
  on_floor: 'On the floor',
  passed: 'Passed',
  failed: 'Failed',
  unfinished: 'Unfinished',
}

export interface ResolutionLink {
  id: string
  title: string
  url: string
  status: ResolutionStatus
}

/** Anything not passed or failed is unfinished business for the next session. */
export const openBusiness = (list: ResolutionLink[]) => list.filter((r) => r.status !== 'passed' && r.status !== 'failed')
