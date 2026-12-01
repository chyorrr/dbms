'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { navFor, isActive } from '@/lib/nav'
import DbStatus from './DbStatus'
import Avatar from './Avatar'
import ActivityBell from './ActivityBell'
import { SearchButton } from './CommandPalette'

interface SidebarProps {
  role: string
  roleLabel: string
  userName: string
  userId: number
  subtitle?: string | null
}

export default function Sidebar({ role, roleLabel, userName, userId, subtitle }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="w-64 h-screen bg-forest text-white flex flex-col fixed left-0 top-0 z-40 border-r-2 border-ink">
      <div className="px-5 pt-6 pb-5 border-b border-white/10">
        <Link href="/" className="flex items-center gap-2 group">
          <span className="font-display font-extrabold text-lg bg-pink text-white px-3 py-0.5 rounded-full border-2 border-ink shadow-[2px_2px_0_0_#E9FF52] group-hover:-rotate-3 transition-transform">
            Post.
          </span>
          <span className="font-display font-bold text-sm tracking-wide text-white/90">Growth OS</span>
        </Link>
        <div className="mt-4"><DbStatus /></div>
        <div className="mt-4 flex items-center gap-2">
          <div className="flex-1"><SearchButton dark /></div>
          <ActivityBell dark />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navFor(role).map(item => {
          const active = isActive(pathname, item.href)
          const Icon = item.icon
          const hood = item.href === '/under-the-hood'
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all border-2 ${
                active
                  ? 'bg-yellow text-ink border-ink shadow-[3px_3px_0_0_#000]'
                  : hood
                    ? 'border-dashed border-yellow/50 text-yellow hover:bg-forest-2'
                    : 'border-transparent text-white/70 hover:text-white hover:bg-forest-2'
              }`}
            >
              <Icon size={17} strokeWidth={active ? 2.75 : 2} />
              {item.label}
              {hood && !active && <span className="ml-auto text-[9px] font-extrabold bg-yellow text-ink px-1.5 py-0.5 rounded">SQL</span>}
            </Link>
          )
        })}
      </nav>

      <div className="p-4 border-t border-white/10 bg-black/15">
        <div className="flex items-center gap-3">
          <Avatar name={userName} id={userId} size={38} />
          <div className="min-w-0">
            <p className="text-sm font-bold truncate">{userName}</p>
            <p className="text-[11px] text-white/60 font-semibold truncate">{roleLabel}{subtitle ? ` · ${subtitle}` : ''}</p>
          </div>
        </div>
        <button onClick={logout} className="w-full mt-3 flex items-center justify-center gap-2 text-white/70 hover:text-ink hover:bg-yellow text-xs font-bold py-2 rounded-lg border-2 border-white/15 hover:border-ink transition-colors">
          <LogOut size={13} /> Sign out
        </button>
      </div>
    </aside>
  )
}
