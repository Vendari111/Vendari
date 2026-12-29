'use client'

import { useEffect, useState } from 'react'
import { Check, Clock3, Copy, KeyRound, MailPlus, ShieldCheck, Trash2, UserRound, Users, X } from 'lucide-react'
import { createBusinessInvite, getBusiness, getBusinessMembers, removeBusinessMember, revokeBusinessInvite, updateBusinessMemberRole } from '@/app/actions/business'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { LoadingButton } from '@/components/ui/loading-button'
import { PageHeader } from '@/components/dashboard/PageHeader'
import { toast } from 'sonner'

const roleLabels: Record<string, string> = { owner: 'Owner', staff: 'Staff', accountant: 'Accountant' }

export default function TeamPage() {
  const [businessId, setBusinessId] = useState('')
  const [members, setMembers] = useState<any[]>([])
  const [invites, setInvites] = useState<any[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('staff')
  const [loading, setLoading] = useState(true)
  const [inviting, setInviting] = useState(false)
  const [workingId, setWorkingId] = useState<number | null>(null)

  const load = async () => {
    const business = await getBusiness()
    if (!business) return
    setBusinessId(String(business.id))
    const result = await getBusinessMembers(String(business.id))
    if (result.success) {
      setMembers(result.data.members || [])
      setInvites(result.data.invites || [])
    } else if ('error' in result) toast.error(result.error)
  }

  useEffect(() => { load().finally(() => setLoading(false)) }, [])

  const invite = async (event: React.FormEvent) => {
    event.preventDefault()
    setInviting(true)
    const result = await createBusinessInvite(businessId, email, role)
    if (result.success) {
      await navigator.clipboard?.writeText(result.data.code)
      toast.success('Invite created and code copied')
      setEmail('')
      await load()
    } else toast.error(result.error)
    setInviting(false)
  }

  const withWorking = async (id: number, action: () => Promise<any>, success: string) => {
    setWorkingId(id)
    const result = await action()
    if (result.success) { toast.success(success); await load() } else toast.error(result.error)
    setWorkingId(null)
  }

  return (
    <div className="dashboard-page md:pl-8">
      <main className="mx-auto max-w-6xl space-y-6">
        <PageHeader eyebrow="Workspace · people" title="Team access" description="Invite trusted people, give them the right level of access, and manage every role from one place." />

        <section className="grid gap-3 sm:grid-cols-3" aria-label="Team overview">
          {[
            { label: 'Active members', value: loading ? '—' : members.length, icon: Users, tone: 'bg-blue/10 text-blue' },
            { label: 'Pending invites', value: loading ? '—' : invites.length, icon: Clock3, tone: 'bg-warning/10 text-warning' },
            { label: 'Workspace owners', value: loading ? '—' : members.filter((member) => member.role === 'owner').length, icon: ShieldCheck, tone: 'bg-positive/10 text-positive' },
          ].map(({ label, value, icon: Icon, tone }) => (
            <Card key={label} className="dashboard-panel">
              <CardContent className="flex items-center gap-4 p-4 sm:p-5">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}><Icon className="h-5 w-5" /></span>
                <div><p className="font-mono text-2xl font-semibold text-ink tabular-nums">{value}</p><p className="mt-0.5 text-xs font-medium text-text-muted">{label}</p></div>
              </CardContent>
            </Card>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <Card className="dashboard-panel overflow-hidden">
            <div className="bg-ink px-5 py-5 text-white sm:px-6">
              <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue/20 text-blue-200"><MailPlus className="h-5 w-5" /></span><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-200">Grow your workspace</p><h2 className="mt-1 font-display text-lg font-semibold">Invite a teammate</h2></div></div>
              <p className="mt-3 text-sm leading-5 text-slate-300">Send a secure, single-use invitation and choose the access they need.</p>
            </div>
            <CardContent className="p-5 sm:p-6">
              <form onSubmit={invite} className="space-y-4">
                <div><label htmlFor="team-email" className="text-sm font-medium text-text-secondary">Email address</label><Input id="team-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com" className="dashboard-input mt-2" /></div>
                <div><label htmlFor="team-role" className="text-sm font-medium text-text-secondary">Workspace role</label><select id="team-role" value={role} onChange={(event) => setRole(event.target.value)} className="dashboard-input mt-2 w-full px-3 py-2"><option value="staff">Staff · daily operations</option><option value="accountant">Accountant · money and reports</option></select></div>
                <div className="rounded-xl border border-border bg-bg px-3.5 py-3 text-xs leading-5 text-text-secondary">
                  <KeyRound className="mr-2 inline h-4 w-4 text-blue" />
                  This single-use invitation expires after seven days. You can update or remove a teammate’s role at any time.
                </div>
                <LoadingButton loading={inviting} type="submit" className="dashboard-primary w-full"><MailPlus className="mr-2 h-4 w-4" />Create invite</LoadingButton>
              </form>
            </CardContent>
          </Card>

          <Card className="dashboard-panel"><CardHeader><CardTitle className="text-ink">People with access</CardTitle><p className="text-sm text-text-secondary">Manage roles without losing sight of who is working in the workspace.</p></CardHeader><CardContent>{loading ? <p className="text-sm text-text-secondary">Loading team...</p> : members.length ? <div className="space-y-3">{members.map((member) => <div key={member.id} className="flex flex-col gap-3 rounded-xl border border-border bg-bg p-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue/10 text-blue"><UserRound className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{member.email}</p><p className="mt-1 text-xs text-text-muted">Added {new Date(member.created_at).toLocaleDateString()}</p></div></div><div className="flex items-center gap-2">{member.role === 'owner' ? <span className="inline-flex items-center gap-1 rounded-full bg-positive/10 px-3 py-1 text-xs font-semibold text-positive"><Check className="h-3 w-3" />Owner</span> : <><select value={member.role} onChange={(event) => withWorking(member.id, () => updateBusinessMemberRole(businessId, member.id, event.target.value), 'Role updated')} className="dashboard-input px-2 py-1.5 text-xs"><option value="staff">Staff</option><option value="accountant">Accountant</option></select><Button type="button" variant="ghost" size="sm" disabled={workingId === member.id} onClick={() => withWorking(member.id, () => removeBusinessMember(businessId, member.id), 'Team member removed')} className="text-negative hover:bg-negative/10" aria-label={`Remove ${member.email}`}><Trash2 className="h-4 w-4" /></Button></>}</div></div>)}</div> : <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center"><Users className="mx-auto h-8 w-8 text-text-muted" /><p className="mt-3 text-sm font-semibold text-ink">You are the only member</p><p className="mt-1 text-sm text-text-secondary">Invite someone to share the work.</p></div>}</CardContent></Card>
        </div>

        <Card className="dashboard-panel"><CardHeader><CardTitle className="text-ink">Pending invites</CardTitle><p className="text-sm text-text-secondary">Share a code with each teammate. Codes expire after seven days.</p></CardHeader><CardContent>{invites.length ? <div className="grid gap-3 md:grid-cols-2">{invites.map((invite) => <div key={invite.id} className="flex items-center justify-between gap-3 rounded-xl border border-warning/20 bg-warning/5 p-4"><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{invite.email}</p><p className="mt-1 text-xs text-warning">{roleLabels[invite.role] || invite.role} · expires {new Date(invite.expires_at).toLocaleDateString()}</p><p className="mt-2 font-mono text-xs text-text-secondary">{invite.code}</p></div><div className="flex shrink-0 gap-1"><Button type="button" variant="ghost" size="sm" onClick={() => navigator.clipboard?.writeText(invite.code).then(() => toast.success('Invite code copied'))} aria-label={`Copy invite for ${invite.email}`}><Copy className="h-4 w-4" /></Button><Button type="button" variant="ghost" size="sm" onClick={() => withWorking(invite.id, () => revokeBusinessInvite(businessId, invite.id), 'Invite revoked')} className="text-negative hover:bg-negative/10" aria-label={`Revoke invite for ${invite.email}`}><X className="h-4 w-4" /></Button></div></div>)}</div> : <p className="py-8 text-center text-sm text-text-secondary">No pending invites right now.</p>}</CardContent></Card>
      </main>
    </div>
  )
}
