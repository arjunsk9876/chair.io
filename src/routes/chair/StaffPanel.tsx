import { useCallback, useEffect, useState } from 'react'
import { btn, inputCls } from '../../components/ui'
import {
  inviteStaff,
  listInvitations,
  listStaff,
  removeStaff,
  STAFF_ROLE_LABEL,
  type Invitation,
  type StaffMember,
  type StaffRole,
} from '../../lib/sync/account'

/** Chairs invite staff by email and give them roles. Invites are accepted when that person signs in. */
export function StaffPanel({ committeeId, myUserId }: { committeeId: string; myUserId: string | undefined }) {
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [invites, setInvites] = useState<Invitation[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffRole>('tech')
  const [message, setMessage] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [s, i] = await Promise.all([listStaff(committeeId), listInvitations(committeeId)])
      setStaff(s)
      setInvites(i)
    } catch (e) {
      setMessage((e as Error).message)
    }
  }, [committeeId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const pending = invites.filter((i) => !i.accepted_at)

  return (
    <section className="max-w-2xl space-y-4" aria-label="Staff">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          const address = email.trim()
          if (!address.includes('@')) {
            setMessage('Enter an email address.')
            return
          }
          try {
            await inviteStaff(committeeId, address, role)
            setMessage(`Invited ${address} as ${STAFF_ROLE_LABEL[role]}. They get access when they sign in with that email.`)
            setEmail('')
            await refresh()
          } catch (err) {
            setMessage((err as Error).message)
          }
        }}
      >
        <label className="flex flex-1 flex-col text-xs">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@school.org" className={inputCls} />
        </label>
        <label className="flex flex-col text-xs">
          Role
          <select value={role} onChange={(e) => setRole(e.target.value as StaffRole)} className={inputCls}>
            {(Object.keys(STAFF_ROLE_LABEL) as StaffRole[]).map((r) => (
              <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>
            ))}
          </select>
        </label>
        <button className={btn}>Invite</button>
      </form>
      {message && <p role="status" className="text-sm text-zinc-600 dark:text-zinc-300">{message}</p>}

      <div>
        <h3 className="mb-1 text-sm font-medium">Staff</h3>
        {staff.length === 0 ? (
          <p className="text-sm text-zinc-500">No staff yet. Conference leadership can always open this committee.</p>
        ) : (
          <ul className="divide-y rounded border text-sm dark:divide-zinc-800 dark:border-zinc-800">
            {staff.map((s) => (
              <li key={`${s.user_id}-${s.role}`} className="flex items-center justify-between p-2">
                <span>
                  {s.email || 'Unknown email'} · {STAFF_ROLE_LABEL[s.role]}
                  {s.user_id === myUserId && ' (you)'}
                </span>
                <button
                  type="button"
                  className="text-xs underline"
                  aria-label={`Remove ${s.email} as ${STAFF_ROLE_LABEL[s.role]}`}
                  onClick={async () => {
                    try {
                      await removeStaff(committeeId, s.user_id, s.role)
                      await refresh()
                    } catch (err) {
                      setMessage((err as Error).message)
                    }
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pending.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium">Waiting to sign in</h3>
          <ul className="divide-y rounded border text-sm dark:divide-zinc-800 dark:border-zinc-800">
            {pending.map((i) => (
              <li key={i.id} className="p-2">
                {i.email} · {STAFF_ROLE_LABEL[i.role]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
