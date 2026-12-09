// Signed-in staff: session, conferences, committees and invitations in the database.

import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import type { CommitteeKind } from '../pipeline'
import { supabase } from '../supabase'

export type StaffRole = 'chair' | 'vice_chair' | 'tech' | 'backroom' | 'frontroom' | 'crisis_director' | 'helper'

export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  chair: 'Chair',
  vice_chair: 'Vice chair',
  tech: 'Tech',
  backroom: 'Backroom',
  frontroom: 'Frontroom',
  crisis_director: 'Crisis director',
  helper: 'Helper',
}

export interface RemoteCommittee {
  id: string
  name: string
  kind: CommitteeKind
  conference_id: string
  conference: string
}

export interface Conference {
  id: string
  name: string
  leader: boolean
}

export interface StaffMember {
  user_id: string
  role: StaffRole
  email: string
}

export interface Invitation {
  id: string
  email: string
  role: StaffRole
  accepted_at: string | null
}

let accepted = false

/** The current sign-in, kept up to date. Accepts pending invitations once per page load. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    void client.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = client.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (session && supabase && !accepted) {
      accepted = true
      void supabase.rpc('accept_invitations')
    }
  }, [session])
  return { session, ready }
}

export async function signOut() {
  await supabase?.auth.signOut()
}

function client() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

/** Surfaces database errors as exceptions with a readable message. */
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

export async function listConferences(userId: string): Promise<Conference[]> {
  const [confs, leads] = await Promise.all([
    client().from('conferences').select('id,name').order('created_at'),
    client().from('conference_leaders').select('conference_id').eq('user_id', userId),
  ])
  const led = new Set((check(leads) ?? []).map((l: { conference_id: string }) => l.conference_id))
  return (check(confs) ?? []).map((c: { id: string; name: string }) => ({ ...c, leader: led.has(c.id) }))
}

export async function listCommittees(): Promise<RemoteCommittee[]> {
  const rows = check(
    await client().from('committees').select('id,name,type,conference_id,conferences(name)').order('created_at'),
  ) as unknown as { id: string; name: string; type: CommitteeKind; conference_id: string; conferences: { name: string } | null }[]
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.type,
    conference_id: r.conference_id,
    conference: r.conferences?.name ?? '',
  }))
}

/** True if the signed-in user can open this committee. */
export async function canOpenCommittee(id: string): Promise<boolean> {
  const { data, error } = await client().from('committees').select('id').eq('id', id).maybeSingle()
  return !error && !!data
}

export async function createConference(name: string): Promise<string> {
  return check(await client().rpc('create_conference', { p_name: name })) as string
}

export async function createRemoteCommittee(conferenceId: string, name: string, kind: CommitteeKind): Promise<string> {
  const id = check(
    await client().rpc('create_committee', { p_conference: conferenceId, p_name: name, p_type: kind }),
  ) as string
  // Store the committee type in its state so every workspace knows it.
  check(
    await client().rpc('apply_changes', {
      p_committee: id,
      p_changes: [{ collection: 'meta', item_id: 'kind', data: { v: kind }, deleted: false }],
      p_name: '',
    }),
  )
  return id
}

export async function listStaff(committeeId: string): Promise<StaffMember[]> {
  return check(
    await client().from('committee_staff').select('user_id,role,email').eq('committee_id', committeeId),
  ) as StaffMember[]
}

export async function listInvitations(committeeId: string): Promise<Invitation[]> {
  return check(
    await client()
      .from('invitations')
      .select('id,email,role,accepted_at')
      .eq('committee_id', committeeId)
      .order('created_at'),
  ) as Invitation[]
}

export async function inviteStaff(committeeId: string, email: string, role: StaffRole) {
  check(await client().rpc('invite_staff', { p_committee: committeeId, p_email: email, p_role: role }))
}

export async function removeStaff(committeeId: string, userId: string, role: StaffRole) {
  check(await client().rpc('remove_staff', { p_committee: committeeId, p_user: userId, p_role: role }))
}

/** Accepts invitations to the signed-in email now (also done automatically on sign-in). */
export async function acceptInvitations(): Promise<number> {
  return check(await client().rpc('accept_invitations')) as number
}
