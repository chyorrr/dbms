'use client'

import { useMemo, useState } from 'react'
import { Search, ShieldCheck, Sparkles, Users, Radar, Building2 } from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatDate, formatNum } from '@/lib/format'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import ExportButton from '@/components/ExportButton'
import StatCard from '@/components/StatCard'
import Avatar from '@/components/Avatar'
import { ErrorState, EmptyState, SkeletonRows } from '@/components/States'

const ROLE_STYLE: Record<string, { short: string; chip: string; icon: any; accent: string }> = {
  'Administrator': { short: 'Admin', chip: 'bg-ink text-yellow', icon: ShieldCheck, accent: '#1C1A17' },
  'Creator': { short: 'Creator', chip: 'bg-yellow', icon: Sparkles, accent: '#E9FF52' },
  'Manager': { short: 'Manager', chip: 'bg-teal text-white', icon: Users, accent: '#2EB8A0' },
  'A&R / Talent Scout': { short: 'A&R', chip: 'bg-lavender', icon: Radar, accent: '#C9B6FF' },
  'Brand / Marketing Professional': { short: 'Brand', chip: 'bg-pink text-white', icon: Building2, accent: '#FF6B8A' },
}

function detail(u: any) {
  switch (u.role_name) {
    case 'Creator': return <>{u.category} · <b>{formatNum(u.followers)}</b> followers</>
    case 'Manager': return <>Handles <b>{u.crew_size}</b> {u.crew_size === 1 ? 'creator' : 'creators'}</>
    case 'A&R / Talent Scout': return <>{u.specialization}{u.brand_name ? <> · works for <b>{u.brand_name}</b></> : ' · independent'}</>
    case 'Brand / Marketing Professional': return <>Works for <b>{u.brand_name}</b></>
    default: return <>Full platform access</>
  }
}

export default function UsersPage() {
  const { data, error, loading, reload, queries } = useApi<any>('/api/users')
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<string | null>(null)

  const users = useMemo(() => {
    const q = search.toLowerCase().trim()
    return (data?.users || []).filter((u: any) =>
      (!role || u.role_name === role) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.brand_name || '').toLowerCase().includes(q))
    )
  }, [data, search, role])

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Users &"
        highlight="roles"
        subtitle="Every account joined with its role and 1:1 specialisation table (creators, managers, a_r_professionals) and the brand it works for."
        actions={<><ExportButton dataset="users" /><SqlPeek queries={queries} /></>}
      />

      {error ? <ErrorState message={error} onRetry={reload} /> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 mb-6 stagger">
            {(data?.roles || Object.keys(ROLE_STYLE).map(r => ({ role_name: r, users: 0 }))).map((r: any) => {
              const st = ROLE_STYLE[r.role_name]
              return (
                <button key={r.role_name} onClick={() => setRole(role === r.role_name ? null : r.role_name)} className={`text-left rounded-2xl ${role === r.role_name ? 'ring-4 ring-pink' : ''}`}>
                  <StatCard label={st?.short || r.role_name} value={r.users} format={n => String(Math.round(n))} icon={st?.icon} accent={st?.accent === '#1C1A17' ? '#E9FF52' : st?.accent} loading={loading && !data} hint={role === r.role_name ? 'filtering ✓' : 'click to filter'} />
                </button>
              )
            })}
          </div>

          <div className="card p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
                <input className="input pl-10" placeholder="Search name, email or brand…" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              {role && <button onClick={() => setRole(null)} className="btn btn-sm btn-ghost">Clear role filter</button>}
              <span className="text-xs font-bold text-ink-muted">{users.length} of {data?.users?.length ?? 0}</span>
            </div>

            {loading && !data ? <SkeletonRows rows={6} /> : users.length === 0 ? (
              <EmptyState title="No users match" message="Try a different search or clear the role filter." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-brutal">
                  <thead>
                    <tr><th>User</th><th>Role</th><th>Profile</th><th className="hidden md:table-cell">Joined</th><th className="hidden lg:table-cell">user_id</th></tr>
                  </thead>
                  <tbody>
                    {users.map((u: any) => {
                      const st = ROLE_STYLE[u.role_name]
                      return (
                        <tr key={u.user_id}>
                          <td>
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <Avatar name={u.name} id={u.user_id} size={36} />
                              <div className="min-w-0">
                                <p className="font-bold truncate">{u.name}</p>
                                <p className="text-xs text-ink-muted truncate">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td><span className={`chip ${st?.chip || 'bg-paper'}`}>{st?.short || u.role_name}</span></td>
                          <td className="text-[13px] font-medium min-w-[200px]">{detail(u)}</td>
                          <td className="hidden md:table-cell text-xs font-semibold text-ink-muted whitespace-nowrap">{formatDate(u.created_at)}</td>
                          <td className="hidden lg:table-cell font-mono text-xs">{u.user_id}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
