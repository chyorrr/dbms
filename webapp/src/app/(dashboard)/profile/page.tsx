'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogOut, Plus, Save, Trash2, CalendarDays, Mail, ShieldCheck, Users, Megaphone, BadgeCheck, ArrowUpRight, Link2 } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import { ErrorState, SkeletonRows } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatDate, formatFull, creatorSlug } from '@/lib/format'
import { announceSessionChange } from '@/components/SessionSync'

export default function ProfilePage() {
  const router = useRouter()
  const { data, error, loading, reload, queries } = useApi<any>('/api/profile')
  const [form, setForm] = useState({ name: '', category: '', bio: '' })
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)

  const profile = data?.profile
  const accounts: any[] = data?.accounts || []
  const isCreator = !!profile?.creator_id

  useEffect(() => {
    if (profile) setForm({ name: profile.name || '', category: profile.category || '', bio: profile.bio || '' })
  }, [profile])

  const dirty = profile && (form.name !== (profile.name || '') || form.category !== (profile.category || '') || form.bio !== (profile.bio || ''))

  async function save() {
    setSaving(true)
    try {
      await send('/api/profile', 'PUT', form)
      toast('Profile saved', { kind: 'sql', detail: `BEGIN · UPDATE users${isCreator ? ' · UPDATE creators' : ''} · COMMIT` })
      reload()
      router.refresh()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setSaving(false)
    }
  }

  async function removeAccount(a: any) {
    if (removing !== a.account_id) {
      setRemoving(a.account_id)
      return
    }
    try {
      const res = await send(`/api/accounts?id=${a.account_id}`, 'DELETE')
      const c = res.cascaded
      toast(`@${a.username} unlinked`, { kind: 'sql', detail: `DELETE FROM social_accounts → cascaded ${c.posts} posts, ${c.metrics} snapshots, ${c.history} history rows` })
      setRemoving(null)
      reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    announceSessionChange()
    router.push('/login')
    router.refresh()
  }

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader
        eyebrow="users ⋈ roles ⋈ creators"
        title="Your"
        highlight="profile."
        subtitle="Name lives in users, category and bio live in the creators specialisation table — both saved in one transaction."
        actions={
          <>
            <SqlPeek queries={queries} />
            <button onClick={logout} className="btn btn-pink btn-sm"><LogOut size={14} />Sign out</button>
          </>
        }
      />

      {loading && !data ? (
        <SkeletonRows rows={3} className="h-32" />
      ) : profile && (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
          <aside className="card p-6 bg-paper text-center relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-24 bg-yellow border-b-2 border-ink bg-dots" style={{ backgroundColor: '#E9FF52' }} />
            <div className="relative pt-8">
              <div className="inline-block rounded-full shadow-brutal">
                <Avatar name={profile.name} id={profile.user_id} size={96} />
              </div>
              <h2 className="h-display text-2xl mt-4">{profile.name}</h2>
              <span className="sticker bg-lavender mt-2">{profile.role_name}</span>
              {profile.category && <p className="text-sm font-bold text-teal mt-3">{profile.category}</p>}
              {profile.bio && <p className="text-sm text-ink-muted font-medium mt-2 leading-relaxed">{profile.bio}</p>}
            </div>
            <dl className="relative mt-6 space-y-2 text-left">
              <Row icon={Mail} label="Email" value={profile.email} />
              <Row icon={CalendarDays} label="Member since" value={formatDate(profile.created_at)} />
              <Row icon={ShieldCheck} label="user_id" value={`#${profile.user_id}${profile.creator_id ? ` · creator_id #${profile.creator_id}` : ''}`} />
              {isCreator && <Row icon={Users} label="Managers" value={String(profile.managers)} />}
              {isCreator && <Row icon={Megaphone} label="Campaigns" value={String(profile.campaigns)} />}
            </dl>
            <button onClick={logout} className="btn btn-ghost w-full mt-6 lg:hidden"><LogOut size={15} />Sign out</button>
          </aside>

          <div className="space-y-6 min-w-0">
            {isCreator && <MediaKitCard path={`/c/${creatorSlug(profile.creator_id, profile.name)}`} />}
            <section className="card p-5 sm:p-6">
              <h2 className="h-display text-xl mb-4">Edit details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="name">Display name <span className="normal-case text-ink-muted font-semibold">· users.name</span></label>
                  <input id="name" className="input" value={form.name} maxLength={100} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>
                {isCreator && (
                  <div>
                    <label className="label" htmlFor="category">Category <span className="normal-case text-ink-muted font-semibold">· creators.category</span></label>
                    <input id="category" className="input" value={form.category} maxLength={100} onChange={e => setForm({ ...form, category: e.target.value })} />
                  </div>
                )}
                {isCreator && (
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="bio">Bio <span className="normal-case text-ink-muted font-semibold">· creators.bio</span></label>
                    <textarea id="bio" rows={3} className="input resize-none" value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} />
                  </div>
                )}
              </div>
              <div className="flex items-center justify-end gap-3 mt-5">
                {dirty && <span className="text-xs font-bold text-ink-muted">Unsaved changes</span>}
                <button onClick={save} disabled={!dirty || saving || !form.name.trim()} className="btn btn-primary">
                  <Save size={15} />{saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </section>

            {isCreator && (
              <section className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <p className="eyebrow">social_accounts · creator 1 : N accounts</p>
                    <h2 className="h-display text-xl">Linked accounts</h2>
                  </div>
                  <Link href="/accounts/add" className="btn btn-yellow btn-sm"><Plus size={14} />Link account</Link>
                </div>
                {accounts.length === 0 ? (
                  <p className="text-sm text-ink-muted font-medium">No accounts linked yet.</p>
                ) : (
                  <div className="space-y-3">
                    {accounts.map(a => (
                      <div key={a.account_id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl border-2 border-ink bg-cream">
                        <PlatformBadge platform={a.platform} iconOnly />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold truncate">@{a.username}</p>
                          <p className="text-[11px] font-semibold text-ink-muted">{a.posts} posts · linked {formatDate(a.created_at)}</p>
                        </div>
                        <p className="font-display font-extrabold text-xl tabular-nums">{formatFull(a.followers)}</p>
                        <button
                          onClick={() => removeAccount(a)}
                          onBlur={() => setRemoving(null)}
                          className={`btn btn-sm ${removing === a.account_id ? 'btn-pink' : 'btn-ghost'}`}
                          title="Unlink — cascades to posts, metrics and history"
                        >
                          <Trash2 size={13} />{removing === a.account_id ? 'Confirm' : 'Unlink'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 text-sm bg-cream border border-line rounded-lg px-3 py-2">
      <Icon size={14} className="text-ink-muted shrink-0" />
      <span className="font-semibold text-ink-muted">{label}</span>
      <span className="font-bold ml-auto truncate">{value}</span>
    </div>
  )
}

function MediaKitCard({ path }: { path: string }) {
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])

  async function copy() {
    const url = window.location.origin + path
    try {
      await navigator.clipboard.writeText(url)
      toast('Media kit link copied', { detail: url })
    } catch {
      toast('Could not copy the link', { kind: 'error' })
    }
  }

  return (
    <section className="card p-5 sm:p-6 bg-yellow relative overflow-hidden">
      <div className="absolute inset-0 bg-dots opacity-10" />
      <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
        <span className="w-12 h-12 rounded-xl bg-ink text-yellow border-2 border-ink flex items-center justify-center shrink-0 -rotate-3">
          <BadgeCheck size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow !text-ink">Public · no login needed</p>
          <h2 className="h-display text-xl">Your media kit</h2>
          <p className="text-sm font-medium mt-0.5">A live, shareable page with your audience, growth and best posts — send it to brands.</p>
          <p className="font-mono text-xs font-semibold mt-2 truncate bg-paper border-2 border-ink rounded-lg px-2.5 py-1.5">{origin}{path}</p>
        </div>
        <div className="flex sm:flex-col gap-2 shrink-0">
          <a href={path} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">Open<ArrowUpRight size={14} /></a>
          <button onClick={copy} className="btn btn-ghost btn-sm"><Link2 size={14} />Copy link</button>
        </div>
      </div>
    </section>
  )
}
